import { markCollaborationChange } from './collaboration-change.server.ts'
import { readSnapshots } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { RepositoryProvider, RepositoryScope } from './repository.server.ts'
import type { Transaction } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type {
  RepositoryEventBus,
  CollaborationEvent,
} from '../../../../contexts/repository/contracts/index.ts'
import {
  withFirestoreTransactionScope,
  firestoreTransaction,
} from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
type ReadableMentions = (
  db: Firestore,
  tx: Transaction,
  repositoryId: string,
  body?: string,
) => Promise<string[]>
type IssueProvider = (
  db: Firestore,
) => Pick<ReturnType<typeof import('./issue.server.ts').firestoreIssues>, 'create'>

import {
  canPostDiscussionComment,
  collaborationEvent,
  canReactToDiscussionComment,
  changeDiscussion,
  changeDiscussionAnnouncement,
  changeDiscussionComment,
  initialDiscussionState,
  retainCommentHistory,
  type CommentRevision,
} from '../../../../contexts/repository/contracts/persistence.ts'
import {
  readCommentReactions,
  writeCommentReaction,
} from '../../../../infrastructure/persistence/repository/firestore/comment-reactions.server.ts'
import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import type {
  DiscussionCategory,
  DiscussionReader,
  DiscussionSummary,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type { SubmitDiscussion } from '../../../../contexts/repository/contracts/persistence.ts'

type Discussion = Omit<DiscussionSummary, 'id'> & {
  repositoryId: string
  body: string
  question: boolean
  answerId: string | null
  authorId: string
  createdAt?: number
  mentionedUserIds?: string[]
  collaborationRevision?: number
  announcementVersion?: number
  announcementWithdrawnAt?: number
  announcementCreationHash?: string
}
type Category = Omit<DiscussionCategory, 'id'> & { repositoryId: string }

/** Creation intent remains stable across edits without retaining the old plaintext. */
const bodyHash = (body: string) => createHash('sha256').update(body).digest('hex')

/** 以來源庫授權讀取討論及留言，並在來源交易提交異動。 */
export function firestoreDiscussions(
  firestoreRepositories: RepositoryProvider,
  readableMentions: ReadableMentions,
  firestoreIssues: IssueProvider,
  publisher: Pick<RepositoryEventBus<TransactionScope>, 'publish'>,
  db: Firestore,
  scope: RepositoryScope,
  bus?: RepositoryEventBus<TransactionScope>,
) {
  const { repositoryId, subject } = scope
  const discussions = db.collection('discussions')
  const categories = db.collection('discussionCategories')
  const categoryNames = db.collection('discussionCategoryNames')
  const numbers = db.collection('discussionNumbers')
  const repositories = firestoreRepositories(db)

  const reader: DiscussionReader = {
    categories: () =>
      runFirestoreTransaction(
        db,
        async (transaction) => {
          if (!(await repositories.scope(transaction, scope, 'read'))) return []
          const result = await transaction.get(categories.where('repositoryId', '==', repositoryId))
          return result.docs
            .map((doc) => {
              const { name, format } = doc.data() as Category
              return { id: doc.id, name, format }
            })
            .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
        },
        { readOnly: true },
      ),
    list: () =>
      runFirestoreTransaction(
        db,
        async (transaction) => {
          if (!(await repositories.scope(transaction, scope, 'read'))) return []
          const result = await transaction.get(
            discussions.where('repositoryId', '==', repositoryId),
          )
          return result.docs
            .filter((doc) => doc.get('announcementWithdrawnAt') === undefined)
            .map((doc) => {
              const { number, title, categoryId, closed, version, lastActivityAt } =
                doc.data() as Discussion
              return {
                id: doc.id,
                number,
                title,
                categoryId,
                closed,
                version,
                ...(lastActivityAt !== undefined && { lastActivityAt }),
              }
            })
            .sort(
              (a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0) || b.number - a.number,
            )
        },
        { readOnly: true },
      ),
    detail: (number) =>
      runFirestoreTransaction(
        db,
        async (transaction) => {
          const repo = await repositories.scope(transaction, scope, 'read')
          if (!repo) return undefined
          const result = await transaction.get(
            discussions
              .where('repositoryId', '==', repositoryId)
              .where('number', '==', number)
              .limit(1),
          )
          const doc = result.docs[0]
          if (!doc || doc.get('announcementWithdrawnAt') !== undefined) return undefined
          const { title, categoryId, closed, version, body, question, answerId, mentionedUserIds } =
            doc.data() as Discussion
          const [entries, linkedIssues, category] = await Promise.all([
            transaction.get(doc.ref.collection('comments')),
            transaction.get(db.collection('issues').where('sourceDiscussionId', '==', doc.id)),
            transaction.get(categories.doc(categoryId)),
          ])
          return {
            id: doc.id,
            title,
            categoryId,
            closed,
            version,
            number,
            body,
            ...(category.get('repositoryId') === repositoryId &&
            category.get('format') === 'announcement'
              ? {
                  announcement: {
                    version: doc.get('announcementVersion') ?? 1,
                    ownerGeneration: repo.ownerGeneration ?? 0,
                  },
                }
              : {}),
            question,
            answerId,
            ...(mentionedUserIds ? { mentionedUserIds } : {}),
            issueNumbers: linkedIssues.docs
              .filter((issue) => issue.get('repositoryId') === repositoryId)
              .map((issue) => Number(issue.get('number')))
              .sort((a, b) => a - b),
            // 只投影已保存的中繼資料，舊資料缺值時維持未知。
            comments: (
              await Promise.all(
                entries.docs.map(async (comment) => {
                  const authorId: unknown = comment.get('authorId')
                  const createdAt: unknown = comment.get('createdAt')
                  return {
                    id: comment.id,
                    body: comment.get('deleted') ? '' : String(comment.get('body')),
                    history: comment.get('deleted')
                      ? []
                      : ((comment.get('history') ?? []) as CommentRevision[]),
                    ...(comment.get('deleted') && typeof comment.get('deletedBy') === 'string'
                      ? { deletedBy: comment.get('deletedBy') }
                      : {}),
                    ...(comment.get('moderated') === true ? { moderated: true } : {}),
                    reactions: comment.get('deleted')
                      ? []
                      : await readCommentReactions(transaction, comment.ref, subject),
                    ...(Array.isArray(comment.get('mentionedUserIds')) && !comment.get('deleted')
                      ? { mentionedUserIds: comment.get('mentionedUserIds') as string[] }
                      : {}),
                    version: comment.get('version') ?? 1,
                    ...(typeof comment.get('updatedAt') === 'number'
                      ? { updatedAt: comment.get('updatedAt') }
                      : {}),
                    ...(comment.get('deleted') === true ? { deleted: true } : {}),
                    ...(comment.get('parentId')
                      ? { parentId: String(comment.get('parentId')) }
                      : {}),
                    ...(typeof authorId === 'string' && authorId ? { authorId } : {}),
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
            ),
          }
        },
        { readOnly: true },
      ),
  }

  const publish = async (transaction: Transaction, event: CollaborationEvent) => {
    await withFirestoreTransactionScope(db, transaction, (atomic) =>
      (bus ?? publisher).publish(atomic, event),
    )
    return event
  }
  const submit: SubmitDiscussion = async (command) => {
    const committed = await runFirestoreTransaction(db, async (transaction) => {
      const repository = await repositories.scope(
        transaction,
        scope,
        command.action === 'start' ||
          command.action === 'comment' ||
          command.action === 'edit-comment' ||
          command.action === 'delete-comment' ||
          command.action === 'add-reaction' ||
          command.action === 'remove-reaction'
          ? 'read'
          : command.action === 'revise-announcement' || command.action === 'withdraw-announcement'
            ? 'maintain'
            : 'write',
      )
      if (!repository || repository.archived) return false
      if (command.action === 'create-category') {
        const { id, name, format } = command
        const reference = categories.doc(id)
        const reservation = categoryNames.doc(stableTupleKey([repositoryId, name.toLowerCase()]))
        const [record, reserved] = await readSnapshots(transaction, [reference, reservation])
        if (record.exists)
          return (
            record.get('repositoryId') === repositoryId &&
            record.get('name') === name &&
            record.get('format') === format
          )
        if (reserved.exists) return false
        markCollaborationChange(db, transaction, repositoryId)
        transaction.create(reservation, { categoryId: id })
        transaction.create(reference, { repositoryId, name, format } satisfies Category)
        return true
      }
      if (command.action === 'start') {
        const { id, categoryId, title, body } = command
        const reference = discussions.doc(id)
        const counter = numbers.doc(repositoryId)
        const [record, category, numbered] = await readSnapshots(transaction, [
          reference,
          categories.doc(categoryId),
          counter,
        ])
        if (category.get('repositoryId') !== repositoryId) return false
        const format = category.get('format')
        if (format !== 'open' && format !== 'question' && format !== 'announcement') return false
        // Publishing is a Maintainer/Admin capability; ordinary discussion participation remains readable.
        if (
          format === 'announcement' &&
          !(await repositories.scope(transaction, scope, 'maintain'))
        )
          return false
        const intentHash = bodyHash(JSON.stringify([title, body]))
        if (record.exists)
          return (
            record.get('announcementWithdrawnAt') === undefined &&
            record.get('repositoryId') === repositoryId &&
            record.get('categoryId') === categoryId &&
            record.get('authorId') === subject &&
            (format === 'announcement' && record.get('announcementCreationHash') !== undefined
              ? record.get('announcementCreationHash') === intentHash
              : record.get('title') === title && record.get('body') === body)
          )
        const number = Number(numbered.get('last') ?? 0) + 1
        const mentionedUserIds = await readableMentions(db, transaction, repositoryId, body)
        const now = Date.now()
        transaction.set(counter, { last: number })
        markCollaborationChange(db, transaction, repositoryId)
        transaction.create(reference, {
          repositoryId,
          categoryId,
          title,
          body,
          number,
          authorId: subject,
          ...(mentionedUserIds.length ? { mentionedUserIds } : {}),
          createdAt: now,
          collaborationRevision: 1,
          lastActivityAt: now,
          ...initialDiscussionState(format),
          ...(format === 'announcement'
            ? { announcementVersion: 1, announcementCreationHash: intentHash }
            : {}),
        } satisfies Discussion)
        return publish(
          transaction,
          collaborationEvent({
            type: 'discussion.created',
            repositoryId,
            resourceKind: 'discussion',
            resourceId: id,
            number,
            actorId: subject,
            occurredAt: now,
            collaborationRevision: 1,
            mentionedUserIds,
            participantIds: [],
          }),
        )
      }
      const reference = discussions.doc(command.discussionId)
      const current = (await transaction.get(reference)).data() as Discussion | undefined
      if (current?.repositoryId !== repositoryId || current.announcementWithdrawnAt !== undefined)
        return false
      if (command.action === 'revise-announcement' || command.action === 'withdraw-announcement') {
        const category = await transaction.get(categories.doc(current.categoryId))
        if (
          category.get('repositoryId') !== repositoryId ||
          category.get('format') !== 'announcement'
        )
          return false
        const now = Date.now()
        const patch = changeDiscussionAnnouncement(current, command, now)
        if (!patch) return false
        const mentionedUserIds =
          command.action === 'revise-announcement'
            ? await readableMentions(db, transaction, repositoryId, command.body)
            : []
        markCollaborationChange(db, transaction, repositoryId)
        transaction.update(reference, {
          ...patch,
          mentionedUserIds,
          announcementCreationHash:
            current.announcementCreationHash ??
            bodyHash(JSON.stringify([current.title, current.body])),
          lastActivityAt: Math.max(now, current.lastActivityAt ?? 0),
        })
        return true
      }
      if (command.action === 'create-issue') {
        const id = stableTupleKey([
          'discussion-issue',
          repositoryId,
          command.discussionId,
          subject,
          command.id,
        ])
        return Boolean(
          await firestoreIssues(db).create(
            transaction,
            { ...scope, id: repositoryId },
            id,
            current.title,
            {
              body: current.body,
              sourceDiscussionId: command.discussionId,
            },
          ),
        )
      }
      if (command.action === 'comment') {
        const comment = reference.collection('comments').doc(command.id)
        const record = await transaction.get(comment)
        if (record.exists)
          return (
            !current.closed &&
            record.get('authorId') === subject &&
            !record.get('deleted') &&
            (record.get('createBodyHash') ?? bodyHash(String(record.get('body')))) ===
              bodyHash(command.body) &&
            record.get('parentId') === command.parentId
          )
        const parent = command.parentId
          ? await transaction.get(reference.collection('comments').doc(command.parentId))
          : undefined
        const parentKind = !parent
          ? 'none'
          : !parent.exists || parent.get('deleted')
            ? 'missing'
            : parent.get('parentId')
              ? 'reply'
              : 'comment'
        if (!canPostDiscussionComment(current, parentKind)) return false
        const now = Date.now()
        const mentions = await readableMentions(db, transaction, repositoryId, command.body)
        const collaborationRevision = (current.collaborationRevision ?? 0) + 1
        transaction.create(comment, {
          body: command.body,
          ...(mentions.length ? { mentionedUserIds: mentions } : {}),
          createBodyHash: bodyHash(command.body),
          version: 1,
          ...(command.parentId ? { parentId: command.parentId } : {}),
          authorId: subject,
          createdAt: now,
          collaborationRevision,
        })
        markCollaborationChange(db, transaction, repositoryId)
        transaction.update(reference, {
          lastActivityAt: Math.max(now, current.lastActivityAt ?? 0),
          collaborationRevision,
        })
        return publish(
          transaction,
          collaborationEvent({
            type: 'discussion.commented',
            repositoryId,
            resourceKind: 'discussion',
            resourceId: reference.id,
            number: current.number,
            actorId: subject,
            occurredAt: now,
            collaborationRevision,
            mentionedUserIds: mentions,
            participantIds: [current.authorId, parent?.get('authorId')].filter(
              (id): id is string => typeof id === 'string' && !!id,
            ),
          }),
        )
      }
      if (command.action === 'add-reaction' || command.action === 'remove-reaction') {
        const comment = reference.collection('comments').doc(command.commentId)
        const record = await transaction.get(comment)
        if (
          !record.exists ||
          !canReactToDiscussionComment(current, { deleted: record.get('deleted') })
        )
          return false
        return writeCommentReaction(transaction, comment, repositoryId, subject, command)
      }
      if (
        command.action === 'edit-comment' ||
        command.action === 'delete-comment' ||
        command.action === 'moderate-comment'
      ) {
        const comment = reference.collection('comments').doc(command.commentId)
        const record = await transaction.get(comment)
        if (!record.exists) return false
        const revision = changeDiscussionComment(
          current,
          {
            authorId: record.get('authorId'),
            version: record.get('version'),
            deleted: record.get('deleted'),
          },
          subject,
          command,
          command.action === 'moderate-comment',
        )
        if (!revision) return false
        const now = Date.now()
        const mentions = await readableMentions(db, transaction, repositoryId, revision.body)
        transaction.update(comment, {
          ...revision,
          history: retainCommentHistory(
            (record.get('history') ?? []) as CommentRevision[],
            { version: record.get('version') ?? 1, body: String(record.get('body')) },
            subject,
            now,
            command.action !== 'edit-comment',
          ),
          mentionedUserIds: mentions,
          createBodyHash: record.get('createBodyHash') ?? bodyHash(String(record.get('body'))),
          updatedAt: now,
        })
        markCollaborationChange(db, transaction, repositoryId)
        transaction.update(reference, {
          lastActivityAt: Math.max(now, current.lastActivityAt ?? 0),
        })
        return true
      }
      const change = changeDiscussion(current, command)
      if (!change) return false
      if (command.action === 'answer') {
        const comment = await transaction.get(
          reference.collection('comments').doc(command.commentId),
        )
        if (!comment.exists || comment.get('deleted')) return false
        if (current.answerId !== command.commentId) {
          const collaborationRevision = (current.collaborationRevision ?? 0) + 1
          markCollaborationChange(db, transaction, repositoryId)
          transaction.update(reference, { ...change, collaborationRevision })
          return publish(
            transaction,
            collaborationEvent({
              type: 'discussion.answered',
              repositoryId,
              resourceKind: 'discussion',
              resourceId: reference.id,
              number: current.number,
              actorId: subject,
              occurredAt: Date.now(),
              collaborationRevision,
              mentionedUserIds: [],
              participantIds: [current.authorId, comment.get('authorId')].filter(
                (id): id is string => typeof id === 'string' && !!id,
              ),
            }),
          )
        }
      }
      markCollaborationChange(db, transaction, repositoryId)
      transaction.update(reference, change)
      return true
    })
    if (typeof committed === 'boolean') return committed
    if (bus) await bus.dispatch(committed)
    return true
  }
  return { reader, submit }
}

/** Resolve the source discussion using the existing live repository permission snapshot. */
export async function readDiscussionNotificationSource(
  firestoreRepositories: RepositoryProvider,
  scope: TransactionScope,
  repositoryId: string,
  resourceId: string,
  subject: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const repo = await firestoreRepositories(db).readable(repositoryId, subject, transaction)
  if (!repo) return undefined
  const doc = await transaction.get(db.collection('discussions').doc(resourceId))
  if (doc.get('repositoryId') !== repositoryId || doc.get('announcementWithdrawnAt') !== undefined)
    return undefined
  return {
    repositoryId,
    ownerId: repo.ownerId,
    repositoryName: repo.name,
    number: Number(doc.get('number')),
    title: String(doc.get('title')),
  }
}
export async function readDiscussionParticipantPage(
  scope: TransactionScope,
  repositoryId: string,
  resourceId: string,
  occurredAt: number,
  revision: number,
  after?: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db.collection('discussions').doc(resourceId)
  const discussion = await transaction.get(ref)
  if (
    discussion.get('repositoryId') !== repositoryId ||
    discussion.get('announcementWithdrawnAt') !== undefined
  )
    return { recipients: [] }
  const query = ref.collection('comments').orderBy('__name__').limit(20)
  const page = await transaction.get(after ? query.startAfter(after) : query)
  return {
    recipients: page.docs.flatMap((doc) =>
      typeof doc.get('createdAt') === 'number' &&
      doc.get('createdAt') <= occurredAt &&
      (doc.get('collaborationRevision') === undefined ||
        doc.get('collaborationRevision') < revision) &&
      typeof doc.get('authorId') === 'string'
        ? [doc.get('authorId') as string]
        : [],
    ),
    ...(page.size === 20 ? { next: page.docs.at(-1)!.id } : {}),
  }
}

/** Source capability for Notification: resolve the published revision under the current recipient's full read permission. */
export async function readDiscussionAnnouncement(
  firestoreRepositories: RepositoryProvider,
  scope: TransactionScope,
  subject: string,
  repositoryId: string,
  id: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const repo = await firestoreRepositories(db).readable(repositoryId, subject, transaction)
  if (!repo) return undefined
  const record = await transaction.get(db.collection('discussions').doc(id))
  if (
    record.get('repositoryId') !== repositoryId ||
    record.get('announcementWithdrawnAt') !== undefined
  )
    return undefined
  const categoryId = record.get('categoryId')
  if (typeof categoryId !== 'string' || !categoryId) return undefined
  const category = await transaction.get(db.collection('discussionCategories').doc(categoryId))
  if (category.get('repositoryId') !== repositoryId || category.get('format') !== 'announcement')
    return undefined
  return {
    ownerId: repo.ownerId,
    repositoryId,
    id,
    ownerGeneration: repo.ownerGeneration ?? 0,
    version: (record.get('announcementVersion') ?? 1) as number,
  }
}
