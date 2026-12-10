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
    await db.runTransaction(async (tx) => {
      const ref = pending.doc(id)
      const task = await tx.get(ref)
      if (!task.exists) return
      const subscriber = routes.get(task.get('subscriber'))
      if (!subscriber) throw new Error('Unknown Repository event subscriber')
      const event = (await tx.get(source(task.get('repositoryId'), task.get('eventId')))).data() as
        RepositoryEvent | undefined
      if (!event || event.type !== subscriber.type)
        throw new Error('Missing or unexpected Repository event')
      await withFirestoreTransactionScope(db, tx, async (scope) => {
        if (event.type === 'issue.closed' && subscriber.type === 'issue.closed')
          await subscriber.handle(scope, event)
        else if (event.type === 'issue.assigned' && subscriber.type === 'issue.assigned')
          await subscriber.handle(scope, event)
        else if (
          event.type !== 'issue.assigned' &&
          subscriber.type !== 'issue.assigned' &&
          event.type !== 'issue.closed' &&
          subscriber.type !== 'issue.closed'
        )
          await subscriber.handle(scope, event)
      })
      tx.delete(ref)
    })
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
    async retryPending() {
      let after: string | undefined
      let failed = 0
      for (;;) {
        const query = pending.orderBy(FieldPath.documentId()).limit(40)
        const page = await (after ? query.startAfter(after) : query).get()
        if (page.empty) return failed
        failed += await attempt(page.docs.map((doc) => doc.id))
        after = page.docs[page.size - 1].id
      }
    },
  }
}
