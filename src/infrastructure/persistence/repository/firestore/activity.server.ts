import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase/admin/firestore/unit-of-work.server.ts'
import {
  checkInReceiptStatus,
  checkGeofence,
  checkOutTime,
  currentCheckIn,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  CheckInOutEvent,
  ActivityInput,
  CheckInSession,
} from '../../../../contexts/repository/contracts/activity.ts'
import type { RepositoryEventBus } from '../../../../contexts/repository/contracts/index.ts'
import { withFirestoreTransactionScope } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'

import { coordinates, distanceInKm } from '../../../integrations/google-maps/coordinates.ts'

const calendarDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

type Access = { canManage: boolean; archived: boolean; ownerGeneration: number }
type ActivityScope = { ownerId: string; repositoryId: string }
type AuthorizeActivity = (tx: Transaction, scope: ActivityScope) => Promise<Access | undefined>

/** Resolve the sole active pointer and reauthorize its source within the same transaction.
 * A corrupt pointer is not absence. An ineligible or old-generation source can be replaced
 * without recording an unobserved checkout. An archived source remains pairable on
 * restoration unless another eligible check-in has replaced the pointer.
 */
async function readActiveCheckIn(
  db: Firestore,
  tx: Transaction,
  subject: string,
  scope: ActivityScope,
  access: Access,
  authorize: AuthorizeActivity,
) {
  const pointer = await tx.get(db.collection('activeCheckIns').doc(subject))
  if (!pointer.exists) return null
  const { ownerId, repositoryId, sessionId, ownerGeneration } = pointer.data() ?? {}
  if (
    typeof ownerId !== 'string' ||
    !ownerId ||
    ownerId.includes('/') ||
    typeof repositoryId !== 'string' ||
    !repositoryId ||
    repositoryId.includes('/') ||
    typeof sessionId !== 'string' ||
    !sessionId ||
    sessionId.includes('/') ||
    typeof ownerGeneration !== 'number' ||
    !Number.isSafeInteger(ownerGeneration) ||
    ownerGeneration < 0
  )
    return
  const here = ownerId === scope.ownerId && repositoryId === scope.repositoryId
  const source = here ? access : await authorize(tx, { ownerId, repositoryId })
  if (!source || source.ownerGeneration !== ownerGeneration || (!here && source.archived))
    return null
  const session = (
    await tx.get(
      db
        .collection('repositories')
        .doc(repositoryId)
        .collection('activityOwners')
        .doc(ownerId)
        .collection('activitySessions')
        .doc(sessionId),
    )
  ).data() as CheckInSession | undefined
  if (!session || session.id !== sessionId || !currentCheckIn(session, subject, ownerGeneration))
    return
  return { here, session }
}

export function activity(
  db: Firestore,
  authorize: AuthorizeActivity,
  bus: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: ActivityInput,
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
        const member = access.canManage ? input.member : subject
        let visible = member ? sessions.where('subject', '==', member) : sessions
        if (input.from !== undefined) visible = visible.where('checkedInAt', '>=', input.from)
        if (input.until !== undefined) visible = visible.where('checkedInAt', '<', input.until)
        if (input.action === 'participation') {
          const records = await tx.get(visible.select('subject', 'checkedInAt'))
          const participants = new Set<string>()
          const calendar: Record<string, number> = {}
          for (const record of records.docs) {
            const subject = record.get('subject')
            if (typeof subject === 'string' && subject) participants.add(subject)
            const day = calendarDate.format(record.get('checkedInAt'))
            calendar[day] = (calendar[day] ?? 0) + 1
          }
          return { status: 'ok', participants: [...participants].sort(), calendar } as const
        }
        const active = await readActiveCheckIn(db, tx, subject, input, access, authorize)
        if (active === undefined) return { status: 'conflict' } as const
        const snapshot = await tx.get(visible.orderBy('checkedInAt', 'desc').limit(50))
        return {
          status: 'ok',
          archived: access.archived,
          ownerGeneration: access.ownerGeneration,
          canManage: access.canManage,
          current: active?.here ? active.session : null,
          activeElsewhere: Boolean(active && !active.here),
          sessions: snapshot.docs.map((doc) => doc.data() as CheckInSession),
        } as const
      },
      { readOnly: true },
    )
  }

  return runFirestoreTransaction(db, async (tx) => {
    const access = await authorize(tx, input)
    if (!access) return { status: 'forbidden' } as const
    return writeRepositoryActivity(db, tx, access, bus, subject, input, authorize)
  }).then(async (result) => {
    if (result.status === 'ok' && 'event' in result && result.event)
      await bus.dispatch(result.event)
    return { status: result.status }
  })
}

type ActivityWrite =
  | Extract<ActivityInput, { action: 'check-in' }>
  | (Omit<Extract<ActivityInput, { action: 'check-out' }>, 'sessionId'> &
      ({ sessionId: string; requestedAt?: never } | { sessionId?: never; requestedAt: number }))

export async function writeRepositoryActivity(
  db: Firestore,
  tx: Transaction,
  access: Access,
  bus: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: ActivityWrite,
  authorize: AuthorizeActivity,
) {
  if (
    input.expectedOwnerGeneration !== undefined &&
    input.expectedOwnerGeneration !== access.ownerGeneration
  )
    return { status: 'conflict' } as const
  const { ownerId, repositoryId } = input
  const repository = db.collection('repositories').doc(repositoryId)
  const container = repository.collection('activityOwners').doc(ownerId)
  const sessions = container.collection('activitySessions')
  const active = db.collection('activeCheckIns').doc(subject)
  const eventId = stableTupleKey(['activity', repositoryId, ownerId, subject, input.requestId])
  const receipt = container.collection('receipts').doc(eventId)
  const now = Date.now()
  const existing = (await tx.get(receipt)).data()
  const requestedSession = input.action === 'check-out' ? (input.sessionId ?? null) : null
  const intent = {
    action: input.action,
    requestedSession,
    ownerGeneration: access.ownerGeneration,
    fingerprint: stableTupleKey([
      input.action,
      requestedSession,
      'requestedAt' in input ? (input.requestedAt ?? null) : null,
      input.location?.latitude ?? null,
      input.location?.longitude ?? null,
      input.location?.accuracy ?? null,
      input.location?.capturedAt ?? null,
    ]),
  }
  const receiptStatus = checkInReceiptStatus(
    intent,
    existing as Parameters<typeof checkInReceiptStatus>[1],
  )
  if (receiptStatus) return { status: receiptStatus } as const
  // Only new mutations are subject to the container's write lifecycle.
  if (access.archived) return { status: 'conflict' } as const
  const settings = await tx.get(repository)
  const radius: number | undefined = settings.get('addressRadiusMeters')
  if (radius !== undefined) {
    const center = coordinates(settings.get('addressCenter') ?? settings.get('address') ?? '')
    const location = input.location
    const distance =
      center && location
        ? distanceInKm(center, [location.latitude, location.longitude]) * 1000
        : undefined
    const status = checkGeofence(radius, distance, location?.accuracy ?? 0)
    if (status) return { status } as const
  }
  const pointed = await readActiveCheckIn(db, tx, subject, input, access, authorize)
  if (pointed === undefined) return { status: 'conflict' } as const
  const current = pointed?.here ? pointed.session : null
  if (input.action === 'check-in') {
    if (pointed) return { status: 'conflict' } as const
    if (!(await tx.get(container)).exists) tx.create(container, { ownerId })
    tx.create(sessions.doc(eventId), {
      id: eventId,
      subject,
      checkedInAt: now,
      ownerGeneration: access.ownerGeneration,
      checkInLocation: input.location ?? null,
    } satisfies CheckInSession)
    // Replacing an ineligible source does not modify its historical session.
    tx.set(active, {
      ownerId,
      repositoryId,
      sessionId: eventId,
      ownerGeneration: access.ownerGeneration,
    })
  } else {
    if (!current || (input.sessionId !== undefined && input.sessionId !== current.id))
      return { status: 'conflict' } as const
    const checkedOutAt = checkOutTime(
      current,
      now,
      'requestedAt' in input ? input.requestedAt : undefined,
    )
    if (checkedOutAt === undefined) return { status: 'conflict' } as const
    tx.update(sessions.doc(current.id), {
      checkedOutAt,
      checkOutLocation: input.location ?? null,
    })
    tx.delete(active)
  }
  const event: CheckInOutEvent = {
    id: eventId,
    repositoryId,
    ownerId,
    actorId: subject,
    occurredAt: now,
    type: input.action === 'check-in' ? 'activity.checked-in' : 'activity.checked-out',
    sessionId: current?.id ?? eventId,
  }
  tx.create(receipt, { ownerGeneration: intent.ownerGeneration, fingerprint: intent.fingerprint })
  await withFirestoreTransactionScope(db, tx, (scope) => bus.publish(scope, event))
  return { status: 'ok', event } as const
}
