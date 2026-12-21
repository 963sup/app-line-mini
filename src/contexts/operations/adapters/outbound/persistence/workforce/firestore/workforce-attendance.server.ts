import { activeParticipationPointer } from './workforce-active-participation.server.ts'
import { humanRecords } from './workforce-human.server.ts'
import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type {
  Access,
  ActivityScope,
  ActivityWrite,
  ParticipationCommand,
  ParticipationQuery,
  ParticipationSource,
} from '../../../../../contracts/workforce-persistence.api.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type {
  CheckInOutEvent,
  CheckInSession,
} from '../../../../../contracts/workforce-public.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'

function attendance(db: Firestore, { repositoryId, ownerId }: ActivityScope) {
  const container = db
    .collection('repositories')
    .doc(repositoryId)
    .collection('activityOwners')
    .doc(ownerId)
  return { container, sessions: container.collection('activitySessions') }
}
type AuthorizeActivity = (
  attempt: TransactionScope,
  scope: ActivityScope,
) => Promise<Access | undefined>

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
  ).data()
  if (
    event?.id === eventId &&
    event.repositoryId === repositoryId &&
    (event.type === 'activity.checked-in' || event.type === 'activity.checked-out')
  )
    return event as CheckInOutEvent
}

function participationSource(
  attempt: TransactionScope,
  subject: string,
  authorize: ParticipationSource['authorize'],
): ParticipationSource {
  return {
    movement: () => activeParticipationPointer(attempt, subject).movement(),
    async pointer() {
      return activeParticipationPointer(attempt, subject).read()
    },
    authorize,
    session: (scope, id) => readActivitySession(attempt, scope, id),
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
    (_, attempt) =>
      read(
        participationSource(attempt, subject, (target) => authorize(attempt, target)),
        subject,
      ),
    { readOnly: true },
  )
}

/** Bind session filters to the caller's authorized read-only attempt. */
export function participationQuery(
  attempt: TransactionScope,
  subject: string,
  { repositoryId, ownerId }: ActivityScope,
  authorize: ParticipationSource['authorize'],
): ParticipationQuery {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const { sessions } = attendance(db, { repositoryId, ownerId })
  function visible({ member, from, until }: { member?: string; from?: number; until?: number }) {
    let rows = sessions.orderBy('checkedInAt', 'desc')
    if (member) rows = rows.where('subject', '==', member)
    if (from !== undefined) rows = rows.where('checkedInAt', '>=', from)
    if (until !== undefined) rows = rows.where('checkedInAt', '<', until)
    return rows
  }
  return {
    ...participationSource(attempt, subject, authorize),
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
  }
}

/** Participation writes, receipt and event share the caller's exact attempt. */
export function participationCommand(
  scope: TransactionScope,
  subject: string,
  input: ActivityWrite,
  authorize: ParticipationSource['authorize'],
  publish: (event: CheckInOutEvent) => void,
  fences: ParticipationCommand['fences'],
): ParticipationCommand {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const { ownerId } = input
  const { container, sessions } = attendance(db, input)
  const active = activeParticipationPointer(scope, subject)
  return {
    ...participationSource(scope, subject, authorize),
    key: stableTupleKey,
    setMovement: (value) => active.setMovement(value),
    movementRecords: (origin) =>
      humanRecords(scope, { ...origin, expectedOwnerGeneration: origin.ownerGeneration }, (id) =>
        readActivitySession(scope, origin, id),
      ),
    async receipt(id) {
      return (await tx.get(container.collection('receipts').doc(id))).data()
    },
    fences,
    async start(session, pointer) {
      if (!(await tx.get(container)).exists) tx.create(container, { ownerId })
      tx.create(sessions.doc(session.id), session)
      active.set(pointer)
    },
    finish(id, update) {
      tx.update(sessions.doc(id), update)
      active.clear()
    },
    record(event, receipt) {
      tx.create(container.collection('receipts').doc(event.id), receipt)
      return Promise.resolve(publish(event))
    },
  }
}

/** Read the referenced observation after activity authorization in this same transaction. */
export async function readActivitySession(
  attempt: TransactionScope,
  scope: ActivityScope,
  id: string,
) {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const ref = attendance(db, scope).sessions.doc(id)
  return (await tx.get(ref)).data() as CheckInSession | undefined
}

export async function memberSessions(
  attempt: TransactionScope,
  origin: ActivityScope,
  subject: string,
) {
  const { db, transaction } = firestoreTransaction(attempt)
  const { sessions: collection } = attendance(db, origin)
  const rows = await readCompleteView(
    transaction,
    collection
      .where('subject', '==', subject)
      .select('subject', 'checkedInAt', 'checkedOutAt', 'ownerGeneration'),
    5000,
  )
  return rows.docs.map((row) => ({ ...row.data(), id: row.id }) as CheckInSession)
}
