import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase/admin/firestore/unit-of-work.server.ts'
import {
  attendanceReceiptStatus,
  checkAttendanceRange,
  checkOutTime,
  listRepositoryParticipants,
  selectActivitySession,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  ActivitySessionEvent,
  ActivityInput,
  ActivitySession,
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

export function activity(
  db: Firestore,
  authorize: (tx: Transaction) => Promise<Access | undefined>,
  bus: RepositoryEventBus<TransactionScope>,
  subject: string,
  input: ActivityInput,
) {
  const { ownerId, repositoryId } = input
  const repository = db.collection('repositories').doc(repositoryId)
  const container = repository.collection('activityOwners').doc(ownerId)
  const sessions = container.collection('activitySessions')
  const active = container.collection('active').doc(subject)
  if (input.action === 'list' || input.action === 'participation') {
    return runFirestoreTransaction(
      db,
      async (tx) => {
        const access = await authorize(tx)
        if (!access) return { status: 'forbidden' } as const
        const member = access.canManage ? input.member : subject
        let visible = member ? sessions.where('subject', '==', member) : sessions
        if (input.from !== undefined) visible = visible.where('checkedInAt', '>=', input.from)
        if (input.until !== undefined) visible = visible.where('checkedInAt', '<', input.until)
        if (input.action === 'participation') {
          const records = await tx.get(visible.select('subject', 'checkedInAt'))
          const participants = listRepositoryParticipants(
            records.docs.map(
              (doc) =>
                ({ type: 'activity.checked-in', ownerId, actorId: doc.get('subject') }) as const,
            ),
            () => true, // The session query already applies activity visibility.
          )
          const calendar: Record<string, number> = {}
          for (const record of records.docs) {
            const day = calendarDate.format(record.get('checkedInAt'))
            calendar[day] = (calendar[day] ?? 0) + 1
          }
          return { status: 'ok', participants, calendar } as const
        }
        const pointer = await tx.get(active)
        const id: string | undefined = pointer.get('sessionId')
        const current = id ? ((await tx.get(sessions.doc(id))).data() as ActivitySession) : null
        const snapshot = await tx.get(visible.orderBy('checkedInAt', 'desc').limit(50))
        return {
          status: 'ok',
          archived: access.archived,
          ownerGeneration: access.ownerGeneration,
          canManage: access.canManage,
          current,
          sessions: snapshot.docs.map((doc) => doc.data() as ActivitySession),
        } as const
      },
      { readOnly: true },
    )
  }

  return runFirestoreTransaction(db, async (tx) => {
    const access = await authorize(tx)
    if (!access) return { status: 'forbidden' } as const
    return writeRepositoryActivity(db, tx, access, bus, subject, input)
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
  const active = container.collection('active').doc(subject)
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
  const receiptStatus = attendanceReceiptStatus(
    intent,
    existing as Parameters<typeof attendanceReceiptStatus>[1],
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
    const status = checkAttendanceRange(radius, distance, location?.accuracy ?? 0)
    if (status) return { status } as const
  }
  const currentId: string | undefined = (await tx.get(active)).get('sessionId')
  const transition = selectActivitySession(input, currentId)
  if (!transition) return { status: 'conflict' } as const
  if (transition.action === 'start') {
    if (!(await tx.get(container)).exists) tx.create(container, { ownerId })
    tx.create(sessions.doc(eventId), {
      id: eventId,
      subject,
      checkedInAt: now,
      ownerGeneration: access.ownerGeneration,
      checkInLocation: input.location ?? null,
    } satisfies ActivitySession)
    tx.create(active, { sessionId: eventId })
  } else {
    const current = (await tx.get(sessions.doc(transition.sessionId))).data() as
      ActivitySession | undefined
    const checkedOutAt = checkOutTime(
      current,
      subject,
      now,
      'requestedAt' in input ? input.requestedAt : undefined,
    )
    if (checkedOutAt === undefined || (current?.ownerGeneration ?? 0) !== access.ownerGeneration)
      return { status: 'conflict' } as const
    tx.update(sessions.doc(transition.sessionId), {
      checkedOutAt,
      checkOutLocation: input.location ?? null,
    })
    tx.delete(active)
  }
  const event: ActivitySessionEvent = {
    id: eventId,
    repositoryId,
    ownerId,
    actorId: subject,
    occurredAt: now,
    type: input.action === 'check-in' ? 'activity.checked-in' : 'activity.checked-out',
    sessionId: currentId ?? eventId,
  }
  tx.create(receipt, { ownerGeneration: intent.ownerGeneration, fingerprint: intent.fingerprint })
  await withFirestoreTransactionScope(db, tx, (scope) => bus.publish(scope, event))
  return { status: 'ok', event } as const
}
