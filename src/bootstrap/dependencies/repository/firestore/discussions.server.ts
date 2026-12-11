import {
  canPostDiscussionComment,
  changeDiscussion,
  initialDiscussionState,
} from '../../../../contexts/repository/contracts/persistence.ts'
import { firestoreIssues } from './issue.server.ts'
import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { firestoreRepositories, type RepositoryScope } from './repository.server.ts'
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
}
type Category = Omit<DiscussionCategory, 'id'> & { repositoryId: string }

/** 以來源庫授權讀取討論及留言，並在來源交易提交異動。 */
export function firestoreDiscussions(db: Firestore, scope: RepositoryScope) {
  const { repositoryId, subject } = scope
  const discussions = db.collection('discussions')
  const categories = db.collection('discussionCategories')
  const categoryNames = db.collection('discussionCategoryNames')
  const numbers = db.collection('discussionNumbers')
  const repositories = firestoreRepositories(db)

  const reader: DiscussionReader = {
    categories: () =>
      db.runTransaction(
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
      db.runTransaction(
        async (transaction) => {
          if (!(await repositories.scope(transaction, scope, 'read'))) return []
          const result = await transaction.get(
            discussions.where('repositoryId', '==', repositoryId),
          )
          return result.docs
            .map((doc) => {
              const { number, title, categoryId, closed, version, lastActivityAt } =
                doc.data() as Discussion
              return { id: doc.id, number, title, categoryId, closed, version, lastActivityAt }
            })
            .sort(
              (a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0) || b.number - a.number,
            )
        },
        { readOnly: true },
      ),
    detail: (number) =>
      db.runTransaction(
        async (transaction) => {
          if (!(await repositories.scope(transaction, scope, 'read'))) return undefined
          const result = await transaction.get(
            discussions
              .where('repositoryId', '==', repositoryId)
              .where('number', '==', number)
              .limit(1),
          )
          const doc = result.docs[0]
          if (!doc) return undefined
          const { title, categoryId, closed, version, body, question, answerId } =
            doc.data() as Discussion
          const [entries, linkedIssues] = await Promise.all([
            transaction.get(doc.ref.collection('comments')),
            transaction.get(db.collection('issues').where('sourceDiscussionId', '==', doc.id)),
          ])
          return {
            id: doc.id,
            title,
            categoryId,
            closed,
            version,
            number,
            body,
            question,
            answerId,
            issueNumbers: linkedIssues.docs
              .filter((issue) => issue.get('repositoryId') === repositoryId)
              .map((issue) => Number(issue.get('number')))
              .sort((a, b) => a - b),
            // 只投影已保存的中繼資料，舊資料缺值時維持未知。
            comments: entries.docs
              .map((comment) => {
                const authorId: unknown = comment.get('authorId')
                const createdAt: unknown = comment.get('createdAt')
                return {
                  id: comment.id,
                  body: String(comment.get('body')),
                  ...(comment.get('parentId') ? { parentId: String(comment.get('parentId')) } : {}),
                  ...(typeof authorId === 'string' && authorId ? { authorId } : {}),
                  ...(typeof createdAt === 'number' && Number.isFinite(createdAt)
                    ? { createdAt }
                    : {}),
                }
              })
              .sort(
                (a, b) =>
                  (a.createdAt ?? Number.MAX_SAFE_INTEGER) -
                    (b.createdAt ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id),
              ),
          }
        },
        { readOnly: true },
      ),
  }

  const submit: SubmitDiscussion = (command) =>
    db.runTransaction(async (transaction) => {
      const repository = await repositories.scope(
        transaction,
        scope,
        command.action === 'start' || command.action === 'comment' ? 'read' : 'write',
      )
      if (!repository || repository.archived) return false
      if (command.action === 'create-category') {
        const { id, name, format } = command
        const reference = categories.doc(id)
        const reservation = categoryNames.doc(
          createHash('sha256')
            .update(JSON.stringify([repositoryId, name.toLowerCase()]))
            .digest('hex'),
        )
        const [record, reserved] = await transaction.getAll(reference, reservation)
        if (record.exists)
          return (
            record.get('repositoryId') === repositoryId &&
            record.get('name') === name &&
            record.get('format') === format
          )
        if (reserved.exists) return false
        transaction.create(reservation, { categoryId: id })
        transaction.create(reference, { repositoryId, name, format } satisfies Category)
        return true
      }
      if (command.action === 'start') {
        const { id, categoryId, title, body } = command
        const reference = discussions.doc(id)
        const counter = numbers.doc(repositoryId)
        const [record, category, numbered] = await transaction.getAll(
          reference,
          categories.doc(categoryId),
          counter,
        )
        if (category.get('repositoryId') !== repositoryId) return false
        if (record.exists)
          return (
            record.get('repositoryId') === repositoryId &&
            record.get('categoryId') === categoryId &&
            record.get('authorId') === subject &&
            record.get('title') === title &&
            record.get('body') === body
          )
        const number = Number(numbered.get('last') ?? 0) + 1
        transaction.set(counter, { last: number })
        transaction.create(reference, {
          repositoryId,
          categoryId,
          title,
          body,
          number,
          authorId: subject,
          lastActivityAt: Date.now(),
          ...initialDiscussionState(category.get('format')),
        } satisfies Discussion)
        return true
      }
      const reference = discussions.doc(command.discussionId)
      const current = (await transaction.get(reference)).data() as Discussion | undefined
      if (current?.repositoryId !== repositoryId) return false
      if (command.action === 'create-issue') {
        const id = createHash('sha256')
          .update(
            JSON.stringify([
              'discussion-issue',
              repositoryId,
              command.discussionId,
              subject,
              command.id,
            ]),
          )
          .digest('hex')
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
            record.get('body') === command.body &&
            record.get('parentId') === command.parentId
          )
        const parent = command.parentId
          ? await transaction.get(reference.collection('comments').doc(command.parentId))
          : undefined
        const parentKind = !parent
          ? 'none'
          : !parent.exists
            ? 'missing'
            : parent.get('parentId')
              ? 'reply'
              : 'comment'
        if (!canPostDiscussionComment(current, parentKind)) return false
        const now = Date.now()
        transaction.create(comment, {
          body: command.body,
          ...(command.parentId ? { parentId: command.parentId } : {}),
          authorId: subject,
          createdAt: now,
        })
        transaction.update(reference, {
          lastActivityAt: Math.max(now, current.lastActivityAt ?? 0),
        })
        return true
      }
      const change = changeDiscussion(current, command)
      if (!change) return false
      if (
        command.action === 'answer' &&
        !(await transaction.get(reference.collection('comments').doc(command.commentId))).exists
      )
        return false
      transaction.update(reference, change)
      return true
    })
  return { reader, submit }
}
