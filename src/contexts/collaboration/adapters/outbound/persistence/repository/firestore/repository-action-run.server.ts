import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { EventFact } from '../../../../../../../core/event/event-fact.core.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import {
  createDeliveryAttempt,
  internalClosureWorkflow,
  issueClosureRun,
} from '../../../../../contracts/repository-persistence.api.ts'
import type {
  AttemptObservation,
  CountActionRuns,
  LoadActionRuns,
} from '../../../../../contracts/repository-persistence.api.ts'
import type { IssueClosed, WorkflowRun } from '../../../../../contracts/repository-public.api.ts'

import type { RepositoryProvider } from './repository-main.server.ts'

function actionRuns(db: Firestore, repositoryId: string) {
  return db.collection('repositories').doc(repositoryId).collection('actionRuns')
}

export function recordIssueClosure(scope: TransactionScope, trigger: IssueClosed) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  tx.create(
    actionRuns(db, trigger.repositoryId).doc(trigger.id),
    issueClosureRun(trigger, Date.now()),
  )
}

export function firestoreActionRuns(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
): LoadActionRuns {
  const repositories = firestoreRepositories(db)
  return (
    subject,
    {
      ownerId,
      repositoryId,
      runId,
      workflows,
      actorId,
      headSha,
      checkSuiteId,
      status,
      branch,
      event,
      created,
      offset,
      limit,
    },
  ) =>
    runFirestoreTransaction(
      db,
      async (transaction) => {
        const repository = await repositories.readable(repositoryId, subject, transaction)
        if (repository?.ownerId !== ownerId) return undefined
        // Local enterprise workflows do not belong to GitHub check suites.
        if (checkSuiteId !== undefined || actorId === null || !workflows.length)
          return { runs: [], total: 0 }
        const ref = actionRuns(db, repositoryId)
        if (runId) {
          const snapshot = await transaction.get(ref.doc(runId))
          return {
            runs: snapshot.exists ? [snapshot.data() as WorkflowRun] : [],
            total: snapshot.exists ? 1 : 0,
          }
        }
        let base = ref.where('workflow', 'in', workflows)
        if (branch) base = base.where('trigger.ref', '==', branch)
        if (event) base = base.where('trigger.type', '==', event)
        if (created)
          base = base
            .where('trigger.occurredAt', '>=', created.from)
            .where('trigger.occurredAt', '<', created.until)
        const query = base.orderBy('trigger.occurredAt', 'desc')
        // Match before counting and paging, using the same authorized snapshot and existing indexes.
        if (actorId || headSha || status) {
          let total = 0
          const runs: Array<WorkflowRun> = []
          let batch = await transaction.get(query.limit(100))
          while (batch.size) {
            for (const doc of batch.docs) {
              const run = doc.data() as WorkflowRun
              if (
                !('attempts' in run) ||
                (actorId && run.trigger.actorId !== actorId) ||
                (headSha && run.trigger.commitId !== headSha) ||
                (status && run.conclusion !== status && run.attempts.at(-1)?.status !== status)
              )
                continue
              if (total >= offset && runs.length < limit) runs.push(run)
              total++
            }
            if (batch.size < 100) break
            batch = await transaction.get(query.startAfter(batch.docs[batch.size - 1]).limit(100))
          }
          return { runs, total }
        }
        const total = (await transaction.get(query.count())).data().count
        if (offset >= total) return { runs: [], total }
        const snapshots = await transaction.get(query.offset(offset).limit(limit))
        return { runs: snapshots.docs.map((doc) => doc.data() as WorkflowRun), total }
      },
      { readOnly: true },
    )
}

export function firestoreActionRunCount(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
): CountActionRuns {
  return (subject, repositoryId, workflows, { from, until }) =>
    runFirestoreTransaction(
      db,
      async (transaction) => {
        if (!(await firestoreRepositories(db).readable(repositoryId, subject, transaction)))
          return { status: 'not-found' } as const
        if (!workflows.length) return { status: 'no-workflows' } as const
        const usage = actionRuns(db, repositoryId)
          .where('workflow', 'in', workflows)
          .where('trigger.occurredAt', '>=', from)
          .where('trigger.occurredAt', '<', until)
          .orderBy('trigger.occurredAt', 'desc')
          .count()
        const snapshot = await transaction.get(usage)
        return { status: 'ok', count: snapshot.data().count } as const
      },
      { readOnly: true },
    )
}

/** Observe only actual execution outcomes. The successful receipt and observation commit together. */
export async function recordClosureAttempt(
  scope: TransactionScope,
  event: EventFact<string> & { repositoryId: string },
  observation: AttemptObservation,
) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  if (event.type !== 'issue.closed') return
  const attempt = createDeliveryAttempt({
    ...observation,
    repositoryId: event.repositoryId,
    eventId: event.id,
    workflow: internalClosureWorkflow,
    triggeredAt: event.occurredAt,
  })
  if (!attempt) return
  const ref = db.collection('repositoryActionAttempts').doc(attempt.id)
  // A failed client acknowledgement may follow a successful transaction. Never overwrite success.
  if (attempt.outcome === 'delivery-error' && (await tx.get(ref)).exists) return
  tx.create(ref, { ...attempt, expiresAt: new Date(attempt.startedAt + 30 * 86_400_000) })
}
