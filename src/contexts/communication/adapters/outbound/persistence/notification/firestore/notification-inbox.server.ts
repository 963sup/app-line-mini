import { readFirestoreSnapshot } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { ReadVisibleIssueSources } from '../../../../../../collaboration/contracts/repository-public.api.ts'
import type {
  AssignmentNotice,
  InboxCursor,
  NotificationRepository,
} from '../../../../../contracts/notification-public.api.ts'

import { inboxCursorScope } from '../../../../../contracts/notification-public.api.ts'

import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { changeThreadFlags } from '../../../../../contracts/notification-persistence.api.ts'
import { FieldPath, Timestamp } from 'firebase-admin/firestore'
import type { DocumentSnapshot, Firestore } from 'firebase-admin/firestore'
import type {
  ReadInbox,
  SetNoticeState,
} from '../../../../../contracts/notification-persistence.api.ts'

type RepositorySummaryReader = (
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
) => Promise<{ ownerId: string; name: string } | undefined>
type ResourceSource = {
  repositoryId: string
  ownerId: string
  repositoryName: string
  number: number
  title: string
}
type VisibleResource = (
  scope: TransactionScope,
  kind: 'pull' | 'discussion',
  repositoryId: string,
  resourceId: string,
  subject: string,
) => Promise<ResourceSource | undefined>

function isValidInboxSourceId(id: unknown): id is string {
  return typeof id === 'string' && !!id && !id.includes('/')
}

/** Resolve each thread against its readable Repository source before projecting or updating it. */
export function firestoreInbox(
  readRepositorySummary: RepositorySummaryReader,
  readVisibleIssueSources: ReadVisibleIssueSources<TransactionScope>,
  readVisibleResource: VisibleResource,
  db: Firestore,
  subject: string,
) {
  const threads = db.collection('notificationThreads')
  async function sources(
    scope: TransactionScope,
    docs: ReadonlyArray<DocumentSnapshot>,
    subscriptions = false,
  ) {
    // Watch-only threads cannot appear in subscription results. Filter before source I/O.
    const candidates = subscriptions
      ? docs.filter((doc) => doc.get('resourceSubscribed') === true)
      : docs
    const byRepository = new Map<string, Array<string>>()
    for (const doc of candidates) {
      const repositoryId = doc.get('repositoryId'),
        issueId = doc.get('issueId')
      if (
        doc.get('resourceKind') !== undefined ||
        !isValidInboxSourceId(repositoryId) ||
        !isValidInboxSourceId(issueId)
      )
        continue
      const hints = byRepository.get(repositoryId)
      if (hints) hints.push(issueId)
      else byRepository.set(repositoryId, [issueId])
    }

    const issues = byRepository.size
      ? await readVisibleIssueSources(scope, { byRepository }, subject)
      : new Map<string, ResourceSource>()
    const rows = await Promise.all(
      candidates.map(async (doc) => {
        const repositoryId = doc.get('repositoryId'),
          kind = doc.get('resourceKind')
        if (!isValidInboxSourceId(repositoryId)) return
        if (kind === undefined) {
          const issue = issues.get(doc.get('issueId'))
          return issue?.repositoryId === repositoryId ? ([doc.id, issue] as const) : undefined
        }
        const id = doc.get('resourceId')
        if ((kind !== 'pull' && kind !== 'discussion') || !isValidInboxSourceId(id)) return
        const source = await readVisibleResource(scope, kind, repositoryId, id, subject)
        return source?.repositoryId === repositoryId ? ([doc.id, source] as const) : undefined
      }),
    )
    return new Map<string, ResourceSource>(rows.filter((row) => row !== undefined))
  }
  // Complete overviews share the existing all-or-nothing candidate limit and one snapshot.
  async function watchedRepositories() {
    return runFirestoreTransaction(
      db,
      async (tx, scope) => {
        const page = await readCompleteView(
          tx,
          db
            .collection('repositorySubscriptions')
            .where('subject', '==', subject)
            .orderBy(FieldPath.documentId()),
        )
        const visible: Array<NotificationRepository & { since: number }> = []
        for (let offset = 0; offset < page.docs.length; offset += 20) {
          const results = await Promise.all(
            page.docs.slice(offset, offset + 20).map(async (doc) => {
              const repositoryId = doc.get('repositoryId')
              if (doc.get('policy.mode') === 'ignored') return
              const since = doc.get('since')
              if (
                !isValidInboxSourceId(repositoryId) ||
                typeof since !== 'number' ||
                !Number.isFinite(since)
              )
                return
              const repository = await readRepositorySummary(scope, repositoryId, subject)
              return (
                repository && {
                  repositoryId,
                  ownerId: repository.ownerId,
                  repositoryName: repository.name,
                  since,
                }
              )
            }),
          )
          for (const repository of results) if (repository) visible.push(repository)
        }
        return visible
      },
      { readOnly: true },
    )
  }

  async function repositoryCounts(subscriptions: boolean) {
    return runFirestoreTransaction(
      db,
      async (tx, scope) => {
        const counts = new Map<string, NotificationRepository & { count: number }>()
        const page = await readCompleteView(
          tx,
          threads
            .where('recipientId', '==', subject)
            .where(subscriptions ? 'subscribed' : 'done', '==', subscriptions)
            .select('issueId', 'repositoryId', 'resourceKind', 'resourceId', 'resourceSubscribed'),
        )
        for (let offset = 0; offset < page.docs.length; offset += 100) {
          const docs = page.docs.slice(offset, offset + 100)
          const visible = await sources(scope, docs, subscriptions)
          for (const doc of docs) {
            const issue = visible.get(doc.id)
            if (!issue) continue
            const entry = counts.get(issue.repositoryId) ?? {
              ownerId: issue.ownerId,
              repositoryId: issue.repositoryId,
              repositoryName: issue.repositoryName,
              count: 0,
            }
            entry.count += 1
            counts.set(issue.repositoryId, entry)
          }
        }
        return [...counts.values()].sort(
          (a, b) => b.count - a.count || a.repositoryName.localeCompare(b.repositoryName),
        )
      },
      { readOnly: true },
    )
  }

  const read: ReadInbox = async (filter = {}) => {
    const { cursor, overview } = filter
    const queryScope = inboxCursorScope(subject, filter)
    const scopeKey = stableTupleKey(queryScope)
    if (cursor && (overview || cursor.scope !== scopeKey)) throw new Error('Invalid inbox cursor')
    const [, repositoryId, view, unread, needle, sort] = queryScope
    if (overview === 'watching')
      return { notices: [], nextCursor: null, watching: await watchedRepositories() }
    if (overview === 'repositories' || overview === 'subscriptions')
      return {
        notices: [],
        nextCursor: null,
        repositories: await repositoryCounts(overview === 'subscriptions'),
      }
    let query = threads.where('recipientId', '==', subject)
    if (repositoryId) query = query.where('repositoryId', '==', repositoryId)
    if (view === 'subscriptions') query = query.where('subscribed', '==', true)
    else query = query.where(view === 'saved' ? 'saved' : 'done', '==', view !== 'inbox')
    if (unread) query = query.where('read', '==', false)
    const direction = sort === 'oldest' ? 'asc' : 'desc'
    query = query.orderBy('occurredAt', direction).orderBy(FieldPath.documentId(), direction)
    if (cursor) query = query.startAfter(cursor.occurredAt, cursor.id)
    const notices: Array<AssignmentNotice> = []
    let nextCursor: InboxCursor | null = null
    let snapshotTime = cursor && new Timestamp(cursor.seconds, cursor.nanos)
    // Bound physical candidate work, not the number of visible matches.
    for (let batch = 0; batch < 8; batch++) {
      const page = await runFirestoreTransaction(db, (tx) => tx.get(query.limit(41)), {
        readOnly: true,
        ...(snapshotTime && { readTime: snapshotTime }),
      })
      snapshotTime ??= page.readTime
      const visible = await readFirestoreSnapshot(db, (scope) =>
        sources(scope, page.docs, view === 'subscriptions'),
      )
      for (const doc of page.docs) {
        const {
          issueId,
          version,
          occurredAt,
          read: inputRead,
          saved,
          done,
          repositoryId: inputRepositoryId,
        } = doc.data()
        const issue = visible.get(doc.id)
        if (!issue) continue
        const matches =
          !needle ||
          `#${issue.number} ${issue.title} ${issue.repositoryName}`.toLowerCase().includes(needle)
        // Do not consume the first matching row that does not fit on this page.
        if (matches && notices.length === 40) return { notices, nextCursor }
        // Only a currently readable source may supply a public continuation position.
        nextCursor = {
          id: doc.id,
          scope: scopeKey,
          occurredAt,
          seconds: snapshotTime.seconds,
          nanos: snapshotTime.nanoseconds,
        }
        if (!matches) continue
        notices.push({
          subscribed: doc.get('subscribed'),
          resourceSubscribed: doc.get('resourceSubscribed') === true,
          ...(doc.get('reason') && { reason: doc.get('reason') }),
          threadId: doc.id,
          ...(Number.isSafeInteger(doc.get('lastReadAt')) && { lastReadAt: doc.get('lastReadAt') }),
          ...(doc.get('resourceKind')
            ? { resourceKind: doc.get('resourceKind'), resourceId: doc.get('resourceId') }
            : { issueId }),
          version,
          occurredAt,
          read: inputRead,
          saved,
          done,
          repositoryId: inputRepositoryId,
          ownerId: issue.ownerId,
          repositoryName: issue.repositoryName,
          number: issue.number,
          title: issue.title,
        })
      }
      const last = page.docs.at(-1)
      if (page.size < 41 || !last) return { notices, nextCursor: null }
      query = query.startAfter(last)
    }
    // Never leak a hidden row's event time or ID just to advance the wire cursor.
    // An authorized but nonmatching anchor is safe; no safe progress is a read failure.
    if (!nextCursor) throw new RangeError('Inbox scan exceeds safe continuation capacity')
    return { notices, nextCursor }
  }
  const set: SetNoticeState = (intent) =>
    runFirestoreTransaction(db, async (tx, scope) => {
      const docs = await tx.getAll(...intent.threadIds.map((id) => threads.doc(id)))
      if (docs.some((doc) => !doc.exists || doc.get('recipientId') !== subject)) return false
      const visible = await sources(scope, docs)
      if (docs.some((doc) => !visible.has(doc.id))) return false
      for (const doc of docs)
        tx.update(doc.ref, {
          ...(intent.field === 'read' && intent.value && { lastReadAt: Date.now() }),
          ...changeThreadFlags(
            doc.get('subscribed'),
            intent,
            Date.now(),
            doc.get('resourceSubscribed'),
          ),
        })
      return true
    })
  async function markRead(ownerId: string, repositoryId: string, through: number) {
    return runFirestoreTransaction(db, async (tx, scope) => {
      const repository = await readRepositorySummary(scope, repositoryId, subject)
      if (repository?.ownerId !== ownerId) return { status: 'not-found' } as const
      const page = await tx.get(
        threads
          .where('recipientId', '==', subject)
          .where('repositoryId', '==', repositoryId)
          .where('read', '==', false)
          .limit(501),
      )
      if (page.size > 500) return { status: 'limit' } as const
      const candidates = page.docs.filter(
        (doc) => Number.isSafeInteger(doc.get('occurredAt')) && doc.get('occurredAt') <= through,
      )
      const visible = await sources(scope, candidates)
      for (const doc of candidates) {
        if (visible.get(doc.id)?.ownerId === ownerId)
          tx.update(doc.ref, { read: true, lastReadAt: Date.now() })
      }
      return { status: 'ok' } as const
    })
  }
  return { read, set, markRead }
}
