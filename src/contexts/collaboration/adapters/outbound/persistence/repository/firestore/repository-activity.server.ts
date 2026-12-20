import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { AdditionalSite } from '../../../../../contracts/repository-persistence.api.ts'
import { distanceInKm, sitePoint } from '../../../../../contracts/repository-persistence.api.ts'
import type {
  Access,
  ActiveCheckIn,
  ActivityScope,
  ActivityWrite,
  HumanRecords,
  ParticipationCommand,
  ParticipationQuery,
  ParticipationSource,
} from '../../../../../../operations/contracts/workforce-persistence.api.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type {
  CheckInOutEvent,
  CheckInSession,
  RepositoryEvent,
} from '../../../../../contracts/repository-public.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { RepositoryProvider } from './repository-main.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'

type ParticipationStores = {
  pointer: (
    scope: TransactionScope,
    subject: string,
  ) => {
    movement: ParticipationSource['movement']
    read: ParticipationSource['pointer']
    setMovement: ParticipationCommand['setMovement']
    set: (value: ActiveCheckIn) => void
    clear: () => void
  }
  records: (
    attempt: TransactionScope,
    scope: ActivityScope & { expectedOwnerGeneration: number },
    session: HumanRecords['session'],
  ) => HumanRecords
}

type AuthorizeActivity = (
  attempt: TransactionScope,
  scope: ActivityScope,
) => Promise<Access | undefined>

/** Bind permission and discovery reads to the same active attempt as participation. */
export function activityReader(scope: TransactionScope, repositories: RepositoryProvider) {
  const { db, transaction } = firestoreTransaction(scope)
  const store = repositories(db)
  return {
    permission: (repositoryId: string, subject: string) =>
      store.activityPermission(transaction, repositoryId, subject),
    visible: (ownerId: string, subject: string) =>
      store.listVisibleInTransaction(transaction, ownerId, subject),
  }
}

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
  stores: ParticipationStores,
  attempt: TransactionScope,
  subject: string,
  authorize: ParticipationSource['authorize'],
): ParticipationSource {
  return {
    movement: () => stores.pointer(attempt, subject).movement(),
    async pointer() {
      return stores.pointer(attempt, subject).read()
    },
    authorize,
    session: (scope, id) => readActivitySession(attempt, scope, id),
  }
}

/** Reuse the actor-bound participation adapter in one read-only authorization snapshot. */
export function readOwnActivity<T>(
  stores: ParticipationStores,
  db: Firestore,
  authorize: AuthorizeActivity,
  subject: string,
  read: (source: ParticipationSource, subject: string) => Promise<T>,
) {
  return runFirestoreTransaction(
    db,
    (_, attempt) =>
      read(
        participationSource(stores, attempt, subject, (target) => authorize(attempt, target)),
        subject,
      ),
    { readOnly: true },
  )
}

/** Bind session filters to the caller's authorized read-only attempt. */
export function participationQuery(
  stores: ParticipationStores,
  attempt: TransactionScope,
  subject: string,
  { repositoryId, ownerId }: ActivityScope,
  authorize: ParticipationSource['authorize'],
): ParticipationQuery {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const sessions = db
    .collection('repositories')
    .doc(repositoryId)
    .collection('activityOwners')
    .doc(ownerId)
    .collection('activitySessions')
  function visible({ member, from, until }: { member?: string; from?: number; until?: number }) {
    let rows = sessions.orderBy('checkedInAt', 'desc')
    if (member) rows = rows.where('subject', '==', member)
    if (from !== undefined) rows = rows.where('checkedInAt', '>=', from)
    if (until !== undefined) rows = rows.where('checkedInAt', '<', until)
    return rows
  }
  return {
    ...participationSource(stores, attempt, subject, authorize),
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
  stores: ParticipationStores,
  scope: TransactionScope,
  subject: string,
  input: ActivityWrite,
  authorize: ParticipationSource['authorize'],
  publish: (event: CheckInOutEvent) => void,
): ParticipationCommand {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const { ownerId, repositoryId } = input
  const repository = db.collection('repositories').doc(repositoryId)
  const container = repository.collection('activityOwners').doc(ownerId)
  const sessions = container.collection('activitySessions')
  const active = stores.pointer(scope, subject)
  return {
    ...participationSource(stores, scope, subject, authorize),
    key: stableTupleKey,
    setMovement: (value) => active.setMovement(value),
    movementRecords: (origin) =>
      stores.records(scope, { ...origin, expectedOwnerGeneration: origin.ownerGeneration }, (id) =>
        readActivitySession(scope, origin, id),
      ),
    async receipt(id) {
      return (await tx.get(container.collection('receipts').doc(id))).data()
    },
    async fences() {
      const settings = await tx.get(repository)
      const additional: Array<AdditionalSite> = settings.get('additionalSites') ?? []
      const primary: { address?: string; addressCenter?: string; addressRadiusMeters?: number } = {
        address: settings.get('address'),
        addressCenter: settings.get('addressCenter'),
        addressRadiusMeters: settings.get('addressRadiusMeters'),
      }
      return [primary, ...additional].flatMap((site) => {
        const radius = site.addressRadiusMeters
        if (radius === undefined) return []
        const center = sitePoint(site)
        const location = input.location
        const distance =
          center && location
            ? distanceInKm(center, [location.latitude, location.longitude]) * 1000
            : undefined
        return [{ radius, distance }]
      })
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
  const ref = db
    .collection('repositories')
    .doc(scope.repositoryId)
    .collection('activityOwners')
    .doc(scope.ownerId)
    .collection('activitySessions')
    .doc(id)
  return (await tx.get(ref)).data() as CheckInSession | undefined
}
