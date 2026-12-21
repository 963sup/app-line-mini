import { firestoreUnitOfWork } from '../../../integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { randomUUID } from 'node:crypto'
import { FieldPath } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import type { RepositoryEvent } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import type { CheckInOutEvent } from '../../../../contexts/operations/contracts/workforce-public.api.ts'
import type { AttemptObservation } from '../../../../contexts/collaboration/contracts/repository-persistence.api.ts'
import type { EventSubscription } from '../../../../core/event/event-fact.core.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/transaction-scope.core.ts'

/** One persisted delivery stream carries independently published Repository and Workforce facts. */
type RepositoryStreamEvent = RepositoryEvent | CheckInOutEvent

export type RepositoryEventSubscription<TScope> = EventSubscription<
  TScope,
  RepositoryStreamEvent
> & {
  /** An explicitly paged consumer returns a continuation; its writes and cursor advance commit together. */
  page?: (scope: TScope, event: RepositoryEvent, cursor?: string) => Promise<string | undefined>
  recordAttempt?: (
    scope: TScope,
    event: RepositoryStreamEvent,
    observation: AttemptObservation,
  ) => Promise<void> | void
}

/** Stage producer facts and named pending work without depending on consumer implementation modules. */
export function firestoreEventPublisher(
  routes: ReadonlyArray<{ name: string; type: RepositoryStreamEvent['type'] }>,
) {
  return {
    publish(scope: TransactionScope, event: RepositoryStreamEvent) {
      const { db, transaction } = firestoreTransaction(scope)
      transaction.create(
        db.collection('repositories').doc(event.repositoryId).collection('events').doc(event.id),
        event,
      )
      for (const route of routes.filter((candidateRoute) => candidateRoute.type === event.type))
        transaction.create(
          db.collection('repositoryEventDeliveries').doc(event.id + '.' + route.name),
          {
            subscriber: route.name,
            repositoryId: event.repositoryId,
            eventId: event.id,
          },
        )
    },
  }
}

export function firestoreEventBus(
  db: Firestore,
  subscribers: Array<RepositoryEventSubscription<TransactionScope>>,
) {
  const routes = new Map(subscribers.map((subscriber) => [subscriber.name, subscriber]))
  if (routes.size !== subscribers.length) throw new Error('Duplicate Repository event subscriber')
  const pending = db.collection('repositoryEventDeliveries')
  const source = (repositoryId: string, id: string) =>
    db.collection('repositories').doc(repositoryId).collection('events').doc(id)
  const delivery = (id: string, name: string) => pending.doc(id + '.' + name)
  const matching = (event: RepositoryStreamEvent) =>
    subscribers.filter((s) => s.type === event.type)

  async function consume(id: string) {
    const attemptId = randomUUID(),
      startedAt = Date.now()
    let attempted:
      | { subscriber: RepositoryEventSubscription<TransactionScope>; event: RepositoryStreamEvent }
      | undefined
    try {
      return await runFirestoreTransaction(db, async (tx, scope) => {
        // A replay that fails before reading the source cannot report the previous attempt.
        attempted = undefined
        const ref = pending.doc(id)
        const task = await tx.get(ref)
        if (!task.exists) return
        const subscriber = routes.get(task.get('subscriber'))
        if (!subscriber) throw new Error('Unknown Repository event subscriber')
        const event = (
          await tx.get(source(task.get('repositoryId'), task.get('eventId')))
        ).data() as RepositoryStreamEvent | undefined
        if (!event || event.type !== subscriber.type)
          throw new Error('Missing or unexpected Repository event')
        attempted = { subscriber, event }
        let next: string | undefined
        if (subscriber.page) {
          if ('sessionId' in event) throw Error('Participation events have no paged consumer')
          next = await subscriber.page(scope, event, task.get('cursor'))
        } else {
          if (event.type === 'issue.closed' && subscriber.type === 'issue.closed')
            await subscriber.handle(scope, event)
          else if (event.type === 'issue.assigned' && subscriber.type === 'issue.assigned')
            await subscriber.handle(scope, event)
          else if (event.type === 'issue.edited' && subscriber.type === 'issue.edited')
            await subscriber.handle(scope, event)
          else if ('resourceKind' in event)
            throw Error('Collaboration events require a paged consumer')
          else if (
            (event.type === 'activity.checked-in' || event.type === 'activity.checked-out') &&
            (subscriber.type === 'activity.checked-in' ||
              subscriber.type === 'activity.checked-out')
          )
            await subscriber.handle(scope, event)
          await subscriber.recordAttempt?.(scope, event, {
            id: attemptId,
            startedAt,
            outcome: 'success',
            observedAt: Date.now(),
          })
        }
        if (next !== undefined) {
          if (next === task.get('cursor')) throw Error('Delivery cursor did not advance')
          tx.update(ref, { cursor: next })
        } else tx.delete(ref)
        return next !== undefined
      })
    } catch (error) {
      const failed = attempted
      if (failed?.subscriber.recordAttempt) {
        const observedAt = Date.now()
        try {
          await firestoreUnitOfWork(db).run(async (scope) => {
            await failed.subscriber.recordAttempt?.(scope, failed.event, {
              id: attemptId,
              startedAt,
              outcome: 'delivery-error',
              observedAt,
            })
          })
        } catch {
          console.error('Repository event attempt recording failed', attemptId)
        }
      }
      console.error('Repository event delivery failed', attemptId)
      throw error
    }
  }

  async function attempt(ids: Array<string>, maxPages = 1) {
    const results = await Promise.allSettled(
      ids.map(async (id) => {
        for (let page = 0; page < maxPages; page++) if (!(await consume(id))) break
      }),
    )
    return results.filter((result) => result.status === 'rejected').length
  }

  return {
    ...firestoreEventPublisher(subscribers),
    dispatch(event: RepositoryStreamEvent) {
      return attempt(
        matching(event).map((s) => delivery(event.id, s.name).id),
        8,
      )
    },
    /** 單次領取至多四十筆。游標順序輪巡，失敗或中斷的投遞仍保留至下一輪。 */
    async retryPending() {
      const cursor = db.collection('repositoryEventRetryCursors').doc('pending')
      const ids = await runFirestoreTransaction(db, async (tx) => {
        const position = await tx.get(cursor)
        const after = position.get('after') as string | undefined
        const query = pending.orderBy(FieldPath.documentId()).select().limit(40)
        let page = await tx.get(after ? query.startAfter(after) : query)
        if (after && page.empty) page = await tx.get(query)
        if (page.size === 40) tx.set(cursor, { after: page.docs[page.size - 1].id })
        else if (position.exists) tx.delete(cursor)
        return page.docs.map((doc) => doc.id)
      })
      // Reuse the forty-page invocation budget: a short queue can drain continuations now.
      const pages = Math.max(1, Math.min(8, Math.floor(40 / Math.max(1, ids.length))))
      return attempt(ids, pages)
    },
  }
}
