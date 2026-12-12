import type { RepositoryProvider } from './repository.server.ts'
type AccountExists = (scope: TransactionScope, uid: string) => Promise<boolean>
type FileRevisionProvider = (
  db: Firestore,
) => (
  tx: Transaction,
  repositoryId: string,
  revisionId: string,
) => Promise<{ fileId: string; title: string; version: number } | undefined>
type ReadableMentions = (
  db: Firestore,
  tx: Transaction,
  repositoryId: string,
  body?: string,
) => Promise<string[]>
type ClassificationProvider = (
  db: Firestore,
  scope: import('./repository.server.ts').RepositoryScope,
) => Pick<
  ReturnType<typeof import('./classifications.server.ts').firestoreClassifications>,
  'copyDiscussionLabels'
>

import { listIssueParticipants } from '../../../../contexts/repository/contracts/persistence.ts'
import {
  canReactToIssueComment,
  canEditIssueContent,
  changeIssue,
  changeIssueComment,
  initialIssueState,
  retainCommentHistory,
  type CommentRevision,
  type IssueChange,
} from '../../../../contexts/repository/contracts/persistence.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { RepositoryEventBus } from '../../../../contexts/repository/contracts/index.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  Issue,
  IssueAssigned,
  IssueClosed,
  IssueAssignment,
  IssueSource,
  IssueTimelineEvent,
  IssueContentRevision,
  RepositoryEvent,
} from '../../../../contexts/repository/contracts/index.ts'
import type {
  ManageIssue,
  IssueContentPatch,
  IssueEditTarget,
  IssueEditFacts,
} from '../../../../contexts/repository/contracts/persistence.ts'
import {
  readCommentReactions,
  writeCommentReaction,
} from '../../../../infrastructure/persistence/repository/firestore/comment-reactions.server.ts'
import {
  readIssueTimeline,
  recordIssueTimeline,
} from '../../../../infrastructure/persistence/repository/firestore/issue-timeline.server.ts'

type Scope = { id: string; ownerId: string; ownerVersion: number | null; subject: string }
/** 持久化 Issue 狀態，不儲存查詢投影。 */
type IssueDocument = Omit<
  Issue,
  | 'id'
  | 'evidence'
  | 'relations'
  | 'comments'
  | 'participants'
  | 'timelineEvents'
  | 'contentHistory'
  | 'canEditContent'
> & { createIntentHash?: string }
const key = (...parts: string[]) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')
const createIntentHash = (title: string, content: Pick<Issue, 'body' | 'sourceDiscussionId'>) =>
  key(title, content.body ?? '', content.sourceDiscussionId ?? '')

export function firestoreIssues(
  firestoreRepositories: RepositoryProvider,
  accountUserExists: AccountExists,
  fileRevision: FileRevisionProvider,
  readableMentions: ReadableMentions,
  firestoreClassifications: ClassificationProvider,
  db: Firestore,
) {
  const issues = db.collection('issues')
  const counts = db.collection('issueNumbers')
  const assignments = db.collection('issueAssignments')
  const repositories = firestoreRepositories(db)

  function source(data: IssueDocument | undefined): IssueSource | undefined {
    if (!data || typeof data.repositoryId !== 'string') return undefined
    return {
      repositoryId: data.repositoryId,
      number: Number(data.number),
      title: String(data.title),
      closeReason: data.closeReason ?? null,
    }
  }

  async function readSource(transaction: Transaction, id: string) {
    return source((await transaction.get(issues.doc(id))).data() as IssueDocument | undefined)
  }

  async function readableSource(transaction: Transaction, id: string, subject: string) {
    const issue = await readSource(transaction, id)
    if (!issue) return undefined
    const repository = await repositories.readable(issue.repositoryId, subject, transaction)
    return repository && { ...issue, ownerId: repository.ownerId, repositoryName: repository.name }
  }

  async function findIssueId(transaction: Transaction, repositoryId: string, number: number) {
    const result = await transaction.get(
      issues.where('repositoryId', '==', repositoryId).where('number', '==', number).limit(1),
    )
    return result.docs[0]?.id
  }

  async function listAssignments(transaction: Transaction, recipientId: string) {
    const result = await transaction.get(assignments.where('recipientId', '==', recipientId))
    return result.docs.map((doc) => assignment(doc.id, doc.data() as IssueAssignment))
  }

  function assignment(id: string, { issueId, version, recipientId, occurredAt }: IssueAssignment) {
    return { id, issueId, version, recipientId, occurredAt }
  }

  async function findAssignment(
    transaction: Transaction,
    issueId: string,
    version: number,
    recipientId: string,
  ) {
    const id = key(issueId, String(version), recipientId)
    const event = (await transaction.get(assignments.doc(id))).data() as IssueAssignment | undefined
    return event?.recipientId === recipientId ? assignment(id, event) : undefined
  }

  async function prepareAssigneeRemoval(transaction: Transaction, subject: string) {
    const [notices, assigned] = await Promise.all([
      transaction.get(assignments.where('recipientId', '==', subject)),
      transaction.get(issues.where('assigneeId', '==', subject)),
    ])
    return {
      apply() {
        for (const notice of notices.docs) transaction.delete(notice.ref)
        for (const issue of assigned.docs)
          transaction.update(issue.ref, {
            assigneeId: null,
            version: Number(issue.get('version')) + 1,
          })
      },
    }
  }

  function readableScope(
    transaction: Transaction,
    scope: Scope,
    required: 'read' | 'triage' | 'write',
  ) {
    return repositories.scope(transaction, { ...scope, repositoryId: scope.id }, required)
  }

  async function create(
    transaction: Transaction,
    scope: Scope,
    id: string,
    title: string,
    content: Pick<Issue, 'body' | 'sourceDiscussionId'> = {},
  ) {
    const repository = await readableScope(transaction, scope, 'read')
    if (!repository) return undefined
    const reference = issues.doc(id)
    const counter = counts.doc(scope.id)
    const [snapshot, numbered] = await transaction.getAll(reference, counter)
    const current = snapshot.data() as IssueDocument | undefined
    if (current)
      return current.repositoryId === scope.id &&
        (current.createIntentHash !== undefined
          ? current.createIntentHash === createIntentHash(title, content)
          : current.title === title &&
            current.body === content.body &&
            current.sourceDiscussionId === content.sourceDiscussionId)
        ? {
            ...current,
            id,
            ...((current.contentRevision ?? 1) === 1 && {
              ...(current.createdAt !== undefined && { updatedAt: current.createdAt }),
              ...initialIssueState(),
            }),
          }
        : undefined
    if (repository.archived) return undefined
    const number = Number(numbered.get('last') ?? 0) + 1
    const now = Date.now()
    const mentionedUserIds = await readableMentions(db, transaction, scope.id, content.body)
    const issue = {
      repositoryId: scope.id,
      number,
      title,
      ...content,
      createdBy: scope.subject,
      createdAt: now,
      updatedAt: now,
      createIntentHash: createIntentHash(title, content),
      ...(mentionedUserIds.length ? { mentionedUserIds } : {}),
      ...initialIssueState(),
    } satisfies IssueDocument
    if (content.sourceDiscussionId)
      await firestoreClassifications(db, { ...scope, repositoryId: scope.id }).copyDiscussionLabels(
        transaction,
        content.sourceDiscussionId,
        id,
      )
    transaction.create(reference, issue)
    transaction.set(counter, { last: number })
    return { id, ...issue }
  }

  async function change(
    bus: RepositoryEventBus<TransactionScope>,
    scope: Scope,
    id: string,
    version: number,
    command: IssueChange,
    expectedNumber?: number,
  ) {
    const committed = await db.runTransaction(async (transaction) => {
      const repository = await readableScope(transaction, scope, 'triage')
      if (!repository || repository.archived) return undefined
      const reference = issues.doc(id)
      const current = (await transaction.get(reference)).data() as IssueDocument | undefined
      if (
        current?.repositoryId !== scope.id ||
        (expectedNumber !== undefined && current.number !== expectedNumber)
      )
        return undefined
      const state = changeIssue(current, version, command)
      if (!state) return undefined
      const next: IssueDocument = {
        ...current,
        ...state,
        updatedAt: Math.max(Date.now(), current.updatedAt ?? 0),
      }
      let published: IssueClosed | IssueAssigned | undefined
      if (command.action === 'assign') {
        const recipient = command.assigneeId
        if (recipient !== null) {
          if (
            !(await withFirestoreTransactionScope(db, transaction, (atomic) =>
              accountUserExists(atomic, recipient),
            )) ||
            !(await repositories.readable(scope.id, recipient, transaction))
          )
            return undefined
          if (recipient !== current.assigneeId) {
            const event: IssueAssigned = {
              type: 'issue.assigned',
              actorId: scope.subject,
              id: key(id, String(next.version), recipient),
              repositoryId: scope.id,
              issueId: id,
              version: next.version,
              recipientId: recipient,
              occurredAt: Date.now(),
            }
            transaction.create(assignments.doc(event.id), event)
            published = event
          }
        }
      } else if (command.action === 'close') {
        const event: IssueClosed = {
          type: 'issue.closed',
          id: key(id, String(next.version)),
          repositoryId: scope.id,
          issueId: id,
          number: current.number,
          version: next.version,
          actorId: scope.subject,
          occurredAt: Date.now(),
          reason: command.reason,
        }
        published = event
      }
      // No asynchronous consumer needs reopen or removal history; persist it locally instead of publishing.
      if (command.action === 'reopen')
        recordIssueTimeline(transaction, reference, scope.id, scope.subject, {
          type: 'issue.reopened',
        })
      if (
        command.action === 'assign' &&
        current.assigneeId &&
        current.assigneeId !== command.assigneeId
      )
        recordIssueTimeline(transaction, reference, scope.id, scope.subject, {
          type: 'issue.unassigned',
          recipientId: current.assigneeId,
        })
      if (published) {
        const event = published
        await withFirestoreTransactionScope(db, transaction, (unit) => bus.publish(unit, event))
      }
      transaction.set(reference, next)
      return { issue: { id, ...next }, published }
    })
    if (committed?.published) await bus.dispatch(committed.published)
    return committed?.issue
  }

  return {
    async readEdit(
      scope: TransactionScope,
      target: IssueEditTarget,
    ): Promise<IssueEditFacts | undefined> {
      const { transaction } = firestoreTransaction(scope)
      const access = await repositories.permission(transaction, target.repositoryId, target.subject)
      if (!access?.canRead || access.ownerId !== target.ownerId) return undefined
      const id = await findIssueId(transaction, target.repositoryId, target.issueNumber)
      if (!id) return undefined
      const current = (await transaction.get(issues.doc(id))).data() as IssueDocument | undefined
      if (
        !current ||
        current.repositoryId !== target.repositoryId ||
        current.number !== target.issueNumber
      )
        return undefined
      return { issue: { ...current, id }, canWrite: access.writeRole, archived: access.archived }
    },
    editMentions(scope: TransactionScope, repositoryId: string, body: string) {
      return readableMentions(db, firestoreTransaction(scope).transaction, repositoryId, body)
    },
    saveEdit(
      scope: TransactionScope,
      issue: Issue,
      patch: IssueContentPatch,
      history: IssueContentRevision,
    ) {
      const { transaction } = firestoreTransaction(scope)
      const ref = issues.doc(issue.id)
      transaction.create(ref.collection('contentRevisions').doc(String(history.revision)), history)
      // Older records had no creation receipt. Capture the known original intent on their first actual edit.
      const existing = issue as IssueDocument
      transaction.update(ref, {
        ...patch,
        createIntentHash: existing.createIntentHash ?? createIntentHash(issue.title, issue),
      })
    },
    create,
    readSource,
    readableSource,
    async readableSources(
      transaction: Transaction,
      input: readonly string[] | { byRepository: ReadonlyMap<string, readonly string[]> },
      subject: string,
    ) {
      const candidates = 'byRepository' in input ? input.byRepository : undefined
      const checked = candidates
        ? await repositories.readableMany([...candidates.keys()], subject, transaction)
        : undefined
      const ids =
        'byRepository' in input
          ? [...input.byRepository].flatMap(([repositoryId, ids]) =>
              checked?.has(repositoryId) ? ids : [],
            )
          : input
      if (!ids.length)
        return new Map<string, NonNullable<Awaited<ReturnType<typeof readableSource>>>>()
      const snapshots = await transaction.getAll(...[...new Set(ids)].map((id) => issues.doc(id)))
      const rows = snapshots.flatMap((doc) => {
        const issue = source(doc.data() as IssueDocument | undefined)
        return issue ? [{ id: doc.id, issue }] : []
      })
      const allowed =
        checked ??
        (await repositories.readableMany(
          [...new Set(rows.map((row) => row.issue.repositoryId))],
          subject,
          transaction,
        ))
      return new Map(
        rows.flatMap(({ id, issue }) => {
          const repo = allowed.get(issue.repositoryId)
          return repo && (!candidates || candidates.get(issue.repositoryId)?.includes(id))
            ? [[id, { ...issue, ownerId: repo.ownerId, repositoryName: repo.name }] as const]
            : []
        }),
      )
    },
    findIssueId,
    listAssignments,
    findAssignment,
    prepareAssigneeRemoval,
    commands(
      scope: Scope,
      bus: RepositoryEventBus<TransactionScope>,
      expectedNumber?: number,
    ): ManageIssue {
      return {
        comment: (id, requestId, body) =>
          db.runTransaction(async (transaction) => {
            const repository = await readableScope(transaction, scope, 'read')
            if (!repository || repository.archived) return undefined
            const issue = issues.doc(id)
            const comment = issue.collection('comments').doc(key(scope.subject, requestId))
            const [source, prior] = await transaction.getAll(issue, comment)
            const current = source.data() as IssueDocument | undefined
            if (
              current?.repositoryId !== scope.id ||
              (expectedNumber !== undefined && current.number !== expectedNumber)
            )
              return undefined
            if (
              prior.exists &&
              (prior.get('deleted') ||
                (prior.get('createBodyHash') ?? key(String(prior.get('body')))) !== key(body))
            )
              return undefined
            if (prior.exists) return { ...current, id }
            const now = Date.now()
            const mentions = await readableMentions(db, transaction, scope.id, body)
            const activity = {
              updatedAt: Math.max(now, current.updatedAt ?? 0),
              mentionedUserIds: [...new Set([...(current.mentionedUserIds ?? []), ...mentions])],
            }
            transaction.create(comment, {
              body,
              createBodyHash: key(body),
              version: 1,
              authorId: scope.subject,
              createdAt: now,
              ...(mentions.length ? { mentionedUserIds: mentions } : {}),
            })
            transaction.update(issue, activity)
            return { ...current, ...activity, id }
          }),
        reactToComment: (id, command) =>
          db.runTransaction(async (transaction) => {
            const repository = await readableScope(transaction, scope, 'read')
            if (!repository || repository.archived) return undefined
            const issue = issues.doc(id)
            const comment = issue.collection('comments').doc(command.commentId)
            const [source, record] = await transaction.getAll(issue, comment)
            const current = source.data() as IssueDocument | undefined
            if (
              !record.exists ||
              current?.repositoryId !== scope.id ||
              (expectedNumber !== undefined && current.number !== expectedNumber) ||
              !canReactToIssueComment({ deleted: record.get('deleted') })
            )
              return undefined
            return (await writeCommentReaction(transaction, comment, scope.subject, command))
              ? { ...current, id }
              : undefined
          }),
        reviseComment: (id, command) =>
          db.runTransaction(async (transaction) => {
            const repository = await readableScope(
              transaction,
              scope,
              command.action === 'moderate-comment' ? 'write' : 'read',
            )
            if (!repository || repository.archived) return undefined
            const issue = issues.doc(id)
            const comment = issue.collection('comments').doc(command.commentId)
            const [source, record] = await transaction.getAll(issue, comment)
            const current = source.data() as IssueDocument | undefined
            if (
              !record.exists ||
              current?.repositoryId !== scope.id ||
              (expectedNumber !== undefined && current.number !== expectedNumber)
            )
              return undefined
            const revision = changeIssueComment(
              {
                authorId: record.get('authorId'),
                version: record.get('version'),
                deleted: record.get('deleted'),
              },
              scope.subject,
              command,
              command.action === 'moderate-comment',
            )
            if (!revision) return undefined
            const now = Date.now()
            const mentions = await readableMentions(db, transaction, scope.id, revision.body)
            const activity = {
              updatedAt: Math.max(now, current.updatedAt ?? 0),
              mentionedUserIds: [...new Set([...(current.mentionedUserIds ?? []), ...mentions])],
            }
            // Preserve actual previous revisions on live comments; removal clears all retained text.
            transaction.update(comment, {
              ...revision,
              history: retainCommentHistory(
                (record.get('history') ?? []) as CommentRevision[],
                { version: record.get('version') ?? 1, body: String(record.get('body')) },
                scope.subject,
                now,
                command.action !== 'edit-comment',
              ),
              createBodyHash: record.get('createBodyHash') ?? key(String(record.get('body'))),
              updatedAt: now,
              mentionedUserIds: mentions,
            })
            transaction.update(issue, activity)
            return { ...current, ...activity, id }
          }),
        create: (requestId, title, body) =>
          db.runTransaction((transaction) =>
            create(
              transaction,
              scope,
              key(scope.id, scope.subject, requestId),
              title,
              body ? { body } : {},
            ),
          ),
        change: (id, version, command) => change(bus, scope, id, version, command, expectedNumber),
      }
    },
    list(scope: Scope, detailNumber?: number) {
      return db.runTransaction(
        async (transaction) => {
          if (!(await readableScope(transaction, scope, 'read'))) return []
          const edges = db.collection('issueRelations')
          const [snapshots, evidence, source, target] = await Promise.all([
            transaction.get(issues.where('repositoryId', '==', scope.id)),
            transaction.get(db.collection('issueEvidence').where('repositoryId', '==', scope.id)),
            transaction.get(edges.where('sourceRepositoryId', '==', scope.id)),
            transaction.get(edges.where('targetRepositoryId', '==', scope.id)),
          ])
          const results = new Map(
            snapshots.docs.map((doc): [string, Issue] => [
              doc.id,
              { id: doc.id, ...(doc.data() as IssueDocument) },
            ]),
          )
          if (detailNumber !== undefined) {
            const issue = [...results.values()].find((issue) => issue.number === detailNumber)
            if (issue) {
              const access = await repositories.permission(transaction, scope.id, scope.subject)
              issue.canEditContent = Boolean(
                access?.canRead &&
                !access.archived &&
                canEditIssueContent(issue, scope.subject, access.writeRole),
              )
              // Read only source-owned facts under the same authorization snapshot.
              const [comments, events, localTimeline, contentHistory] = await Promise.all([
                transaction.get(issues.doc(issue.id).collection('comments')),
                transaction.get(
                  db
                    .collection('repositories')
                    .doc(scope.id)
                    .collection('events')
                    .where('issueId', '==', issue.id),
                ),
                readIssueTimeline(transaction, issues.doc(issue.id), scope.id),
                transaction.get(
                  issues
                    .doc(issue.id)
                    .collection('contentRevisions')
                    .orderBy('revision', 'desc')
                    .limit(20),
                ),
              ])
              issue.contentHistory = contentHistory.docs.map(
                (doc) => doc.data() as IssueContentRevision,
              )
              issue.timelineEvents = events.docs
                .flatMap((doc): IssueTimelineEvent[] => {
                  const event = doc.data() as RepositoryEvent
                  if (
                    (event.type !== 'issue.assigned' &&
                      event.type !== 'issue.closed' &&
                      event.type !== 'issue.edited') ||
                    event.repositoryId !== scope.id ||
                    event.issueId !== issue.id ||
                    !Number.isFinite(event.occurredAt)
                  )
                    return []
                  const common = {
                    id: doc.id,
                    occurredAt: event.occurredAt,
                    ...(typeof event.actorId === 'string' && event.actorId
                      ? { actorId: event.actorId }
                      : {}),
                  }
                  if (event.type === 'issue.edited')
                    return [
                      {
                        ...common,
                        type: event.type,
                        contentRevision: event.contentRevision,
                        titleChanged: event.titleChanged,
                        bodyChanged: event.bodyChanged,
                      },
                    ]
                  return event.type === 'issue.assigned'
                    ? [{ ...common, type: event.type, recipientId: event.recipientId }]
                    : [{ ...common, type: event.type, reason: event.reason }]
                })
                .concat(localTimeline)
                .sort((a, b) => a.occurredAt - b.occurredAt || a.id.localeCompare(b.id))
              // orderBy 會排除缺少時間的舊資料，改為完整讀取後穩定排序。
              issue.comments = (
                await Promise.all(
                  comments.docs.map(async (doc) => {
                    const createdAt: unknown = doc.get('createdAt')
                    return {
                      id: doc.id,
                      body: doc.get('deleted') ? '' : String(doc.get('body')),
                      version: doc.get('version') ?? 1,
                      ...(typeof doc.get('updatedAt') === 'number'
                        ? { updatedAt: doc.get('updatedAt') }
                        : {}),
                      ...(doc.get('deleted') === true ? { deleted: true } : {}),
                      authorId: doc.get('authorId') ?? '',
                      history: doc.get('deleted')
                        ? []
                        : ((doc.get('history') ?? []) as CommentRevision[]),
                      ...(doc.get('deleted') && typeof doc.get('deletedBy') === 'string'
                        ? { deletedBy: doc.get('deletedBy') }
                        : {}),
                      ...(doc.get('moderated') === true ? { moderated: true } : {}),
                      reactions: doc.get('deleted')
                        ? []
                        : await readCommentReactions(transaction, doc.ref, scope.subject),
                      ...(typeof createdAt === 'number' && Number.isFinite(createdAt)
                        ? { createdAt }
                        : {}),
                    }
                  }),
                )
              ).sort(
                (a, b) =>
                  (a.createdAt ?? Number.MAX_SAFE_INTEGER) -
                    (b.createdAt ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id),
              )
              issue.participants = listIssueParticipants(issue)
            }
          }
          for (const entry of evidence.docs) {
            const local = results.get(entry.get('issueId'))
            if (!local) continue
            const revisionId = String(entry.get('revisionId'))
            const revision = await fileRevision(db)(transaction, scope.id, revisionId)
            if (revision)
              (local.evidence ??= []).push({
                revisionId,
                fileId: revision.fileId,
                title: revision.title,
                version: revision.version,
              })
          }
          for (const { records, incoming } of [
            { records: source.docs, incoming: false },
            { records: target.docs, incoming: true },
          ]) {
            for (const edge of records) {
              const local = results.get(edge.get(incoming ? 'targetId' : 'sourceId'))
              if (!local) continue
              const remote = await transaction.get(
                issues.doc(edge.get(incoming ? 'sourceId' : 'targetId')),
              )
              const repositoryId = remote.get('repositoryId')
              if (typeof repositoryId !== 'string') continue
              const repository = await repositories.readable(
                repositoryId,
                scope.subject,
                transaction,
              )
              if (repository)
                (local.relations ??= []).push({
                  kind: edge.get('kind'),
                  incoming,
                  repositoryId,
                  ownerId: repository.ownerId,
                  number: Number(remote.get('number')),
                  title: String(remote.get('title')),
                })
            }
          }
          return [...results.values()].sort((a, b) => b.number - a.number)
        },
        { readOnly: true },
      )
    },
  }
}
