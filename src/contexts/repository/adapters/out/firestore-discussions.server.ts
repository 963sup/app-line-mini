import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { firestoreRepositories, type RepositoryScope } from './firestore-repository.server.ts'
import type {
  DiscussionCategory,
  DiscussionReader,
  DiscussionSummary,
} from '../../application/ports/out/read-discussions.ts'
import type { SubmitDiscussion } from '../../application/ports/out/manage-discussions.ts'

type Discussion = Omit<DiscussionSummary, 'id'> & {
  repositoryId: string
  body: string
  question: boolean
  answerId: string | null
  authorId: string
}
type Category = Omit<DiscussionCategory, 'id'> & { repositoryId: string }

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
          if (!(await repositories.readable(repositoryId, subject, transaction))) return []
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
          if (!(await repositories.readable(repositoryId, subject, transaction))) return []
          const result = await transaction.get(
            discussions.where('repositoryId', '==', repositoryId),
          )
          return result.docs
            .map((doc) => {
              const { number, title, categoryId, closed, version } = doc.data() as Discussion
              return { id: doc.id, number, title, categoryId, closed, version }
            })
            .sort((a, b) => b.number - a.number)
        },
        { readOnly: true },
      ),
    detail: (number) =>
      db.runTransaction(
        async (transaction) => {
          if (!(await repositories.readable(repositoryId, subject, transaction))) return undefined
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
          const entries = await transaction.get(doc.ref.collection('comments'))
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
            comments: entries.docs
              .sort(
                (a, b) =>
                  Number(a.get('createdAt')) - Number(b.get('createdAt')) ||
                  a.id.localeCompare(b.id),
              )
              .map((comment) => ({ id: comment.id, body: String(comment.get('body')) })),
          }
        },
        { readOnly: true },
      ),
  }

  const submit: SubmitDiscussion = (command) =>
    db.runTransaction(async (transaction) => {
      const repository = await repositories.scope(transaction, scope)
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
          question: category.get('format') === 'question',
          answerId: null,
          closed: false,
          version: 1,
        } satisfies Discussion)
        return true
      }
      const reference = discussions.doc(command.discussionId)
      const current = (await transaction.get(reference)).data() as Discussion | undefined
      if (current?.repositoryId !== repositoryId) return false
      if (command.action === 'comment') {
        if (current.closed) return false
        const comment = reference.collection('comments').doc(command.id)
        const record = await transaction.get(comment)
        if (record.exists)
          return record.get('authorId') === subject && record.get('body') === command.body
        transaction.create(comment, {
          body: command.body,
          authorId: subject,
          createdAt: Date.now(),
        })
        return true
      }
      if (current.version !== command.version) return false
      const version = current.version + 1
      if (command.action === 'answer') {
        if (
          !current.question ||
          !(await transaction.get(reference.collection('comments').doc(command.commentId))).exists
        )
          return false
        transaction.update(reference, { answerId: command.commentId, version })
      } else if (command.action === 'clear-answer') {
        if (current.answerId === null) return false
        transaction.update(reference, { answerId: null, version })
      } else {
        const closed = command.action === 'close'
        if (closed === current.closed) return false
        transaction.update(reference, { closed, version })
      }
      return true
    })
  return { reader, submit }
}
