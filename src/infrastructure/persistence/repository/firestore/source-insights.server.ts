import { markChange } from './mark-change.server.ts'
import { readSnapshots } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import { versionReader } from './version-control.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  addVisit,
  internalClosureWorkflow,
  repositorySubscriptions,
  trafficDay,
  trafficDayMs,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type {
  DependencyEdge,
  DiscussionContribution,
  InsightReader,
  InsightStore,
  MeasuredDeliveryAttempt,
  RunMetric,
  TrafficDay,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type { RepositoryProvider } from './repository.server.ts'

/** Read each source through the current repository authorization and one native read transaction. */
export function firestoreSourceInsights(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
): InsightStore {
  const repositories = firestoreRepositories(db)
  const traffic = db.collection('repositoryTrafficDays')
  const dayRef = (id: string, day: string) => traffic.doc(id + '_' + day)
  function reader(tx: Transaction): InsightReader {
    return {
      access: async (id, subject) => {
        const access = await repositories.permission(tx, id, subject)
        if (!access?.canRead) return
        return { ownerId: access.ownerId, canMaintain: access.maintainRole }
      },
      versions: versionReader(db, repositories, tx),
      issueActivity: async (id, now) => {
        const events = await tx.get(
          db
            .collection('repositories')
            .doc(id)
            .collection('events')
            .where('type', 'in', ['issue.created', 'issue.closed'])
            // Cap by event time, never by the arbitrary document ID. Keep older facts for first participation.
            .where('occurredAt', '<=', now)
            .orderBy('occurredAt', 'desc')
            .limit(501)
            .select('actorId', 'occurredAt', 'type', 'resourceKind'),
        )
        return {
          limited: events.size > 500,
          facts: events.docs
            .slice(0, 500)
            .filter(
              (doc) => doc.get('type') === 'issue.closed' || doc.get('resourceKind') === 'issue',
            )
            .map((doc) => ({ authorId: doc.get('actorId'), createdAt: doc.get('occurredAt') })),
        }
      },
      discussionFacts: async (id) => {
        const discussions = await tx.get(
          db
            .collection('discussions')
            .where('repositoryId', '==', id)
            .limit(201)
            .select('authorId', 'createdAt', 'announcementWithdrawnAt'),
        )
        const facts: Array<DiscussionContribution> = []
        let limited = discussions.size > 200
        for (const doc of discussions.docs.slice(0, 200)) {
          if (doc.get('announcementWithdrawnAt') !== undefined) continue
          facts.push({
            kind: 'discussion',
            authorId: doc.get('authorId'),
            createdAt: doc.get('createdAt'),
          })
          const comments = await tx.get(
            doc.ref.collection('comments').limit(101).select('authorId', 'createdAt'),
          )
          limited ||= comments.size > 100
          for (const comment of comments.docs.slice(0, 100))
            facts.push({
              kind: 'comment',
              authorId: comment.get('authorId'),
              createdAt: comment.get('createdAt'),
            })
        }
        return { facts, limited }
      },
      trafficDays: async (id, now) => {
        const start = Math.floor(now / trafficDayMs) * trafficDayMs - 13 * trafficDayMs
        const refs = Array.from({ length: 14 }, (_, i) =>
          dayRef(id, trafficDay(start + i * trafficDayMs)),
        )
        return (await tx.getAll(...refs)).flatMap((doc) =>
          doc.exists ? [doc.data() as TrafficDay] : [],
        )
      },
      dependencies: async (id, subject) => {
        const collection = db.collection('issueRelations')
        const [outgoing, incoming] = await Promise.all([
          tx.get(
            collection
              .where('sourceRepositoryId', '==', id)
              .where('kind', '==', 'blocks')
              .limit(101),
          ),
          tx.get(
            collection
              .where('targetRepositoryId', '==', id)
              .where('kind', '==', 'blocks')
              .limit(101),
          ),
        ])
        const candidates = [
          ...new Map(
            [...outgoing.docs.slice(0, 100), ...incoming.docs.slice(0, 100)].map((doc) => [
              doc.id,
              doc,
            ]),
          ).values(),
        ]
        const ids = [
          ...new Set(
            candidates.flatMap(
              (doc) =>
                [doc.get('sourceRepositoryId'), doc.get('targetRepositoryId')] as Array<string>,
            ),
          ),
        ]
        const allowed = await repositories.readableMany(ids, subject, tx)
        const edges: Array<DependencyEdge> = []
        for (const doc of candidates) {
          const sourceId = String(doc.get('sourceRepositoryId')),
            targetId = String(doc.get('targetRepositoryId'))
          const sourceRepo = allowed.get(sourceId),
            targetRepo = allowed.get(targetId)
          if (!sourceRepo || !targetRepo) continue
          const [source, target] = await readSnapshots(tx, [
            db.collection('issues').doc(String(doc.get('sourceId'))),
            db.collection('issues').doc(String(doc.get('targetId'))),
          ])
          if (
            !source.exists ||
            !target.exists ||
            source.get('repositoryId') !== sourceId ||
            target.get('repositoryId') !== targetId
          )
            continue
          edges.push({
            source: {
              repositoryId: sourceId,
              ownerId: sourceRepo.ownerId,
              number: Number(source.get('number')),
              title: String(source.get('title')),
              ...(source.get('closeReason') === undefined
                ? {}
                : {
                    state:
                      source.get('closeReason') === null ? ('open' as const) : ('closed' as const),
                  }),
            },
            target: {
              repositoryId: targetId,
              ownerId: targetRepo.ownerId,
              number: Number(target.get('number')),
              title: String(target.get('title')),
              ...(target.get('closeReason') === undefined
                ? {}
                : {
                    state:
                      target.get('closeReason') === null ? ('open' as const) : ('closed' as const),
                  }),
            },
          })
        }
        // Candidate bounds are fixed; do not disclose inaccessible edge counts.
        return { edges, limited: true }
      },
      actionRuns: async (id, now) => {
        const runRef = db.collection('repositories').doc(id).collection('actionRuns')
        const [runs, pending, attempts] = await Promise.all([
          tx.get(
            runRef
              .where('workflow', '==', internalClosureWorkflow)
              .where('trigger.occurredAt', '>=', now - 7 * trafficDayMs)
              .where('trigger.occurredAt', '<=', now)
              .orderBy('trigger.occurredAt', 'desc')
              .limit(501),
          ),
          tx.get(
            db
              .collection('repositoryEventDeliveries')
              .where('repositoryId', '==', id)
              .where('subscriber', '==', repositorySubscriptions.closure.name)
              .count(),
          ),
          tx.get(
            db
              .collection('repositoryActionAttempts')
              .where('repositoryId', '==', id)
              .where('startedAt', '>=', now - 7 * trafficDayMs)
              .where('startedAt', '<=', now)
              .orderBy('startedAt', 'desc')
              .limit(501),
          ),
        ])
        const facts: Array<RunMetric> = runs.docs.slice(0, 500).map((doc) => ({
          workflow: doc.get('workflow'),
          occurredAt: doc.get('trigger.occurredAt'),
          startedAt: doc.get('startedAt'),
          recordedAt: doc.createTime.toMillis(),
        }))
        return {
          runs: facts,
          pending: pending.data().count,
          limited: runs.size > 500,
          attempts: attempts.docs.slice(0, 500).map(
            (doc) =>
              ({
                ...doc.data(),
                persistedAt: doc.createTime.toMillis(),
              }) as MeasuredDeliveryAttempt,
          ),
          attemptsLimited: attempts.size > 500,
        }
      },
    }
  }
  return {
    read: (work) => runFirestoreTransaction(db, (tx) => work(reader(tx)), { readOnly: true }),
    observe: (input, now) =>
      runFirestoreTransaction(db, async (tx) => {
        const access = await repositories.permission(tx, input.repositoryId, input.subject)
        if (!access?.canRead || access.ownerId !== input.ownerId)
          return { status: 'not-found' } as const
        const day = trafficDay(now)
        const ref = dayRef(input.repositoryId, day)
        const current = (await tx.get(ref)).data() as TrafficDay | undefined
        const visitor = stableTupleKey([input.repositoryId, day, input.subject])
        const id = stableTupleKey([input.subject, input.requestId])
        const result = addVisit(current ?? { day, visits: [], limited: false }, {
          id,
          visitor,
          source: input.source ?? 'unknown',
          section: input.section,
        })
        if (result.status !== 'ok') return { status: result.status }
        if (result.day === current) return { status: 'ok' } as const
        markChange(db, tx, input.repositoryId, 'traffic')
        if (!current || input.section === 'discussions')
          markChange(db, tx, input.repositoryId, 'collaboration')
        tx.set(ref, {
          ...result.day,
          repositoryId: input.repositoryId,
          expiresAt: new Date(Math.floor(now / trafficDayMs) * trafficDayMs + 14 * trafficDayMs),
        })
        return { status: 'ok' } as const
      }),
  }
}
