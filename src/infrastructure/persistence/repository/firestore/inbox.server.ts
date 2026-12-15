import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  AssignmentNotice,
  InboxCursor,
  NotificationRepository,
  ReadableIssueSource,
} from '../../../../contexts/repository/contracts/index.ts'
import { changeThreadFlags } from '../../../../contexts/repository/contracts/persistence.ts'
import { withFirestoreTransactionScope } from '../../../../infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { FieldPath, Timestamp } from 'firebase-admin/firestore'
import type { DocumentSnapshot, Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ReadInbox,
  SetNoticeState,
} from '../../../../contexts/repository/contracts/persistence.ts'

type RepositorySummaryReader = (
  scope: TransactionScope,
  repositoryId: string,
  subject: string,
) => Promise<{ ownerId: string; name: string } | undefined>
type VisibleIssues = (
  scope: TransactionScope,
  input: ReadonlyArray<string> | { byRepository: ReadonlyMap<string, ReadonlyArray<string>> },
  subject: string,
) => Promise<ReadonlyMap<string, ReadableIssueSource>>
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

function validId(id: unknown): id is string {
  return typeof id === 'string' && !!id && !id.includes('/')
}

/** Resolve each thread against its readable Repository source before projecting or updating it. */
export function firestoreInbox(
  readRepositorySummary: RepositorySummaryReader,
  readVisibleIssueSources: VisibleIssues,
  readVisibleResource: VisibleResource,
  db: Firestore,
  subject: string,
) {
  const threads = db.collection('notificationThreads')
  function sources(tx: Transaction, docs: ReadonlyArray<DocumentSnapshot>) {
    const byRepository = new Map<string, Array<string>>()
    for (const doc of docs) {
      const repositoryId = doc.get('repositoryId'),
        issueId = doc.get('issueId')
      if (doc.get('resourceKind') !== undefined || !validId(repositoryId) || !validId(issueId))
        continue
      const hints = byRepository.get(repositoryId)
      if (hints) hints.push(issueId)
      else byRepository.set(repositoryId, [issueId])
    }
    return withFirestoreTransactionScope(db, tx, async (scope) => {
      const issues = await readVisibleIssueSources(scope, { byRepository }, subject)
      const rows = await Promise.all(
        docs.map(async (doc) => {
          const repositoryId = doc.get('repositoryId'),
            kind = doc.get('resourceKind')
          if (!validId(repositoryId)) return
          if (kind === undefined) {
            const issue = issues.get(doc.get('issueId'))
            return issue?.repositoryId === repositoryId ? ([doc.id, issue] as const) : undefined
          }
          const id = doc.get('resourceId')
          if ((kind !== 'pull' && kind !== 'discussion') || !validId(id)) return
          const source = await readVisibleResource(scope, kind, repositoryId, id, subject)
          return source?.repositoryId === repositoryId ? ([doc.id, source] as const) : undefined
        }),
      )
      return new Map<string, ResourceSource>(rows.filter((row) => row !== undefined))
    })
  }
  async function watchedRepositories() {
    return runFirestoreTransaction(
      db,
      (tx) =>
        withFirestoreTransactionScope(db, tx, async (scope) => {
          const query = db
            .collection('repositorySubscriptions')
            .where('subject', '==', subject)
            .orderBy(FieldPath.documentId())
            .limit(20)
          const visible: Array<NotificationRepository & { since: number }> = []
          let cursor: string | undefined
          for (;;) {
            const page = await tx.get(cursor ? query.startAfter(cursor) : query)
            const results = await Promise.all(
              page.docs.map(async (doc) => {
                const repositoryId = doc.get('repositoryId')
                const since = doc.get('since')
                if (!validId(repositoryId) || typeof since !== 'number' || !Number.isFinite(since))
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
            const last = page.docs.at(-1)
            if (page.size < 20 || !last) return visible
            cursor = last.id
          }
        }),
      { readOnly: true },
    )
  }

  async function repositoryCounts(subscriptions: boolean) {
    const counts = new Map<string, NotificationRepository & { count: number }>()
    const query = threads
      .where('recipientId', '==', subject)
      .where(subscriptions ? 'subscribed' : 'done', '==', subscriptions)
      .select('issueId', 'repositoryId', 'resourceKind', 'resourceId', 'resourceSubscribed')
    let page = await query.limit(100).get()
    for (;;) {
      const visible = await runFirestoreTransaction(db, (tx) => sources(tx, page.docs), {
        readOnly: true,
      })
      for (const doc of page.docs) {
        if (subscriptions && doc.get('resourceSubscribed') === false) continue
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
      const last = page.docs.at(-1)
      if (page.size < 100 || !last) break
      page = await query.startAfter(last).limit(100).get()
    }
    return [...counts.values()].sort(
      (a, b) => b.count - a.count || a.repositoryName.localeCompare(b.repositoryName),
    )
  }

  const read: ReadInbox = async (filter = {}) => {
    const { cursor, repositoryId, view = 'inbox', unread, term, sort, overview } = filter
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
    if (unread && view !== 'subscriptions') query = query.where('read', '==', false)
    const direction = sort === 'oldest' ? 'asc' : 'desc'
    query = query.orderBy('occurredAt', direction).orderBy(FieldPath.documentId(), direction)
    if (cursor) query = query.startAfter(cursor.occurredAt, cursor.id)
    const notices: Array<AssignmentNotice> = []
    const needle = term?.toLowerCase()
    let nextCursor: InboxCursor | null = null
    let snapshotTime = cursor && new Timestamp(cursor.seconds, cursor.nanos)
    for (;;) {
      const page = await runFirestoreTransaction(db, (tx) => tx.get(query.limit(41)), {
        readOnly: true,
        ...(snapshotTime && { readTime: snapshotTime }),
      })
      snapshotTime ??= page.readTime
      const visible = await runFirestoreTransaction(db, (tx) => sources(tx, page.docs), {
        readOnly: true,
      })
      for (const doc of page.docs) {
        if (view === 'subscriptions' && doc.get('resourceSubscribed') === false) continue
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
        if (
          needle &&
          !`#${issue.number} ${issue.title} ${issue.repositoryName}`.toLowerCase().includes(needle)
        )
          continue
        if (notices.length === 40) return { notices, nextCursor }
        notices.push({
          subscribed: doc.get('subscribed'),
          ...(doc.get('resourceSubscribed') === false && { resourceSubscribed: false }),
          ...(doc.get('reason') && { reason: doc.get('reason') }),
          threadId: doc.id,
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
        nextCursor = {
          id: doc.id,
          occurredAt,
          seconds: snapshotTime.seconds,
          nanos: snapshotTime.nanoseconds,
        }
      }
      const last = page.docs.at(-1)
      if (page.size < 41 || !last) return { notices, nextCursor: null }
      query = query.startAfter(last)
    }
  }
  const set: SetNoticeState = (intent) =>
    runFirestoreTransaction(db, async (tx) => {
      const docs = await tx.getAll(...intent.threadIds.map((id) => threads.doc(id)))
      if (docs.some((doc) => !doc.exists || doc.get('recipientId') !== subject)) return false
      const visible = await sources(tx, docs)
      if (docs.some((doc) => !visible.has(doc.id))) return false
      for (const doc of docs)
        tx.update(
          doc.ref,
          changeThreadFlags(
            doc.get('subscribed'),
            intent,
            Date.now(),
            doc.get('resourceSubscribed'),
          ),
        )
      return true
    })
  return { read, set }
}
