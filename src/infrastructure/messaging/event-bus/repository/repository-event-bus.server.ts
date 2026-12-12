import { randomUUID } from 'node:crypto'
import { FieldPath, type Firestore } from 'firebase-admin/firestore'
import type {
  RepositoryEvent,
  RepositoryEventSubscription,
} from '../../../../contexts/repository/contracts/index.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'

export function firestoreEventBus(
  db: Firestore,
  subscribers: RepositoryEventSubscription<TransactionScope>[],
) {
  const routes = new Map(subscribers.map((subscriber) => [subscriber.name, subscriber]))
  if (routes.size !== subscribers.length) throw new Error('Duplicate Repository event subscriber')
  const pending = db.collection('repositoryEventDeliveries')
  const source = (repositoryId: string, id: string) =>
    db.collection('repositories').doc(repositoryId).collection('events').doc(id)
  const delivery = (id: string, name: string) => pending.doc(id + '.' + name)
  const matching = (event: RepositoryEvent) => subscribers.filter((s) => s.type === event.type)

  async function consume(id: string) {
    const attemptId = randomUUID(),
      startedAt = Date.now()
    let attempted:
      | { subscriber: RepositoryEventSubscription<TransactionScope>; event: RepositoryEvent }
      | undefined
    try {
      await db.runTransaction(async (tx) => {
        const ref = pending.doc(id)
        const task = await tx.get(ref)
        if (!task.exists) return
        const subscriber = routes.get(task.get('subscriber'))
        if (!subscriber) throw new Error('Unknown Repository event subscriber')
        const event = (
          await tx.get(source(task.get('repositoryId'), task.get('eventId')))
        ).data() as RepositoryEvent | undefined
        if (!event || event.type !== subscriber.type)
          throw new Error('Missing or unexpected Repository event')
        attempted = { subscriber, event }
        await withFirestoreTransactionScope(db, tx, async (scope) => {
          if (event.type === 'issue.closed' && subscriber.type === 'issue.closed')
            await subscriber.handle(scope, event)
          else if (event.type === 'issue.assigned' && subscriber.type === 'issue.assigned')
            await subscriber.handle(scope, event)
          else if (event.type === 'issue.edited' && subscriber.type === 'issue.edited')
            await subscriber.handle(scope, event)
          else if (
            event.type !== 'issue.edited' &&
            subscriber.type !== 'issue.edited' &&
            event.type !== 'issue.assigned' &&
            subscriber.type !== 'issue.assigned' &&
            event.type !== 'issue.closed' &&
            subscriber.type !== 'issue.closed'
          )
            await subscriber.handle(scope, event)
          await subscriber.recordAttempt?.(scope, event, {
            id: attemptId,
            startedAt,
            outcome: 'success',
            observedAt: Date.now(),
          })
        })
        tx.delete(ref)
      })
    } catch (error) {
      const failed = attempted
      if (failed?.subscriber.recordAttempt) {
        const observedAt = Date.now()
        try {
          await db.runTransaction((tx) =>
            withFirestoreTransactionScope(db, tx, (scope) =>
              Promise.resolve(
                failed.subscriber.recordAttempt?.(scope, failed.event, {
                  id: attemptId,
                  startedAt,
                  outcome: 'delivery-error',
                  observedAt,
                }),
              ),
            ),
          )
        } catch (observationError) {
          console.error(observationError)
        }
      }
      throw error
    }
  }

  async function attempt(ids: string[]) {
    const results = await Promise.allSettled(ids.map(consume))
    for (const result of results) if (result.status === 'rejected') console.error(result.reason)
    return results.filter((result) => result.status === 'rejected').length
  }

  return {
    publish(scope: TransactionScope, event: RepositoryEvent) {
      const { transaction: tx } = firestoreTransaction(scope)
      tx.create(source(event.repositoryId, event.id), event)
      for (const subscriber of matching(event)) {
        tx.create(delivery(event.id, subscriber.name), {
          subscriber: subscriber.name,
          repositoryId: event.repositoryId,
          eventId: event.id,
        })
      }
    },
    dispatch(event: RepositoryEvent) {
      return attempt(matching(event).map((s) => delivery(event.id, s.name).id))
    },
    /** 單次領取至多四十筆。游標順序輪巡，失敗或中斷的投遞仍保留至下一輪。 */
    async retryPending() {
      const cursor = db.collection('repositoryEventRetryCursors').doc('pending')
      const ids = await db.runTransaction(async (tx) => {
        const position = await tx.get(cursor)
        const after = position.get('after') as string | undefined
        const query = pending.orderBy(FieldPath.documentId()).select().limit(40)
        let page = await tx.get(after ? query.startAfter(after) : query)
        if (after && page.empty) page = await tx.get(query)
        if (page.size === 40) tx.set(cursor, { after: page.docs[page.size - 1].id })
        else if (position.exists) tx.delete(cursor)
        return page.docs.map((doc) => doc.id)
      })
      return attempt(ids)
    },
  }
}
