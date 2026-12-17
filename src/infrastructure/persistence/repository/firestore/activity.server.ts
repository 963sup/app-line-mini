import { activeParticipationPointer } from '../../resource/firestore/active-participation.server.ts'
import { readCompleteView } from './read-complete-view.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { distanceInKm, sitePoint } from '../../../../contexts/repository/contracts/persistence.ts'
import type {
  Access,
  ActivityScope,
  ActivityWrite,
  ParticipationHandlers,
  ParticipationSource,
} from '../../../../contexts/resource/contracts/persistence.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ActivityInput,
  CheckInOutEvent,
  CheckInSession,
  RepositoryEvent,
  RepositoryEventBus,
} from '../../../../contexts/repository/contracts/index.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'

type AuthorizeActivity = (tx: Transaction, scope: ActivityScope) => Promise<Access | undefined>

/** Read the persisted check-in/out fact in the caller's existing snapshot.
 * Missing, mismatched or other event kinds cannot authorize private delivery.
 * The caller still checks recipient and current source eligibility.
 */
export async function readActivityEvent(
  scope: TransactionScope,
  repositoryId: string,
  eventId: string,
): Promise<CheckInOutEvent | undefined> {
  const { db, transaction } = firestoreTransaction(scope)
  const event = (
    await transaction.get(
      db.collection('repositories').doc(repositoryId).collection('events').doc(eventId),
    )
  ).data() as RepositoryEvent | undefined
  if (
    event?.id === eventId &&
    event.repositoryId === repositoryId &&
    (event.type === 'activity.checked-in' || event.type === 'activity.checked-out')
  )
    return event
}

function participationSource(
  db: Firestore,
  tx: Transaction,
  subject: string,
  authorize: AuthorizeActivity,
): ParticipationSource {
  return {
    async pointer() {
      return activeParticipationPointer(db, tx, subject).read()
    },
    authorize: (scope) => authorize(tx, scope),
    session: (scope, id) => readActivitySession(db, tx, scope, id),
  }
}

/** Reuse the actor-bound participation adapter in one read-only authorization snapshot. */
export function readOwnActivity<T>(
  db: Firestore,
  authorize: AuthorizeActivity,
  subject: string,
  read: (source: ParticipationSource, subject: string) => Promise<T>,
) {
  return runFirestoreTransaction(
    db,
    (tx) => read(participationSource(db, tx, subject, authorize), subject),
    { readOnly: true },
  )
}

export function activity(
  db: Firestore,
  authorize: AuthorizeActivity,
  bus: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: ActivityInput,
  handlers: ParticipationHandlers,
) {
  const { ownerId, repositoryId } = input
  const repository = db.collection('repositories').doc(repositoryId)
  const container = repository.collection('activityOwners').doc(ownerId)
  const sessions = container.collection('activitySessions')
  if (input.action === 'list' || input.action === 'participation') {
    return runFirestoreTransaction(
      db,
      async (tx) => {
        const access = await authorize(tx, input)
        if (!access) return { status: 'forbidden' } as const
        function visible({
          member,
          from,
          until,
        }: {
          member?: string
          from?: number
          until?: number
        }) {
          let rows = sessions.orderBy('checkedInAt', 'desc')
          if (member) rows = rows.where('subject', '==', member)
          if (from !== undefined) rows = rows.where('checkedInAt', '>=', from)
          if (until !== undefined) rows = rows.where('checkedInAt', '<', until)
          return rows
        }
        return handlers.readParticipation(
          {
            ...participationSource(db, tx, subject, authorize),
            async list(filter, limit) {
              return (await tx.get(visible(filter).limit(limit))).docs.map(
                (doc) => doc.data() as CheckInSession,
              )
            },
            async observations(filter) {
              const rows = await readCompleteView(
                tx,
                visible(filter).select('subject', 'checkedInAt'),
                5000,
              )
              return rows.docs.map((doc) => ({
                subject: doc.get('subject'),
                checkedInAt: doc.get('checkedInAt'),
              }))
            },
          },
          subject,
          input,
          access,
        )
      },
      { readOnly: true },
    )
  }

  return runFirestoreTransaction(db, async (tx) => {
    const access = await authorize(tx, input)
    if (!access) return { status: 'forbidden' } as const
    return writeRepositoryActivity(db, tx, access, bus, subject, input, authorize, handlers)
  }).then(async (result) => {
    if (result.status === 'ok' && 'event' in result && result.event)
      await bus.dispatch(result.event)
    return { status: result.status }
  })
}

export async function writeRepositoryActivity(
  db: Firestore,
  tx: Transaction,
  access: Access,
  bus: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: ActivityWrite,
  authorize: AuthorizeActivity,
  handlers: ParticipationHandlers,
) {
  const { ownerId, repositoryId } = input
  const repository = db.collection('repositories').doc(repositoryId)
  const container = repository.collection('activityOwners').doc(ownerId)
  const sessions = container.collection('activitySessions')
  const active = activeParticipationPointer(db, tx, subject)
  return handlers.recordParticipation(
    {
      ...participationSource(db, tx, subject, authorize),
      key: stableTupleKey,
      async receipt(id) {
        return (await tx.get(container.collection('receipts').doc(id))).data()
      },
      async site() {
        const settings = await tx.get(repository)
        const radius: number | undefined = settings.get('addressRadiusMeters')
        if (radius !== undefined) {
          const center = sitePoint({
            addressCenter: settings.get('addressCenter'),
            address: settings.get('address'),
          })
          const location = input.location
          const distance =
            center && location
              ? distanceInKm(center, [location.latitude, location.longitude]) * 1000
              : undefined

          return { radius, distance }
        }
        return {}
      },
      async start(session, pointer) {
        if (!(await tx.get(container)).exists) tx.create(container, { ownerId })
        tx.create(sessions.doc(session.id), session)
        active.set(pointer)
      },
      finish(id, update) {
        tx.update(sessions.doc(id), update)
        active.clear()
      },
      async record(event, receipt) {
        tx.create(container.collection('receipts').doc(event.id), receipt)
        await withFirestoreTransactionScope(db, tx, (scope) => bus.publish(scope, event))
      },
    },
    subject,
    input,
    access,
    Date.now(),
  )
}

/** Read the referenced observation after activity authorization in this same transaction. */
export async function readActivitySession(
  db: Firestore,
  tx: Transaction,
  scope: ActivityScope,
  id: string,
) {
  const ref = db
    .collection('repositories')
    .doc(scope.repositoryId)
    .collection('activityOwners')
    .doc(scope.ownerId)
    .collection('activitySessions')
    .doc(id)
  return (await tx.get(ref)).data() as CheckInSession | undefined
}
