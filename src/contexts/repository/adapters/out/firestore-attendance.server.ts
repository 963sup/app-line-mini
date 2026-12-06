import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { AttendanceEvent, AttendanceInput, AttendanceSession } from '../../contracts/attendance.ts'
import type { RepositoryEventBus } from '../../application/ports/out/repository-event-bus.ts'

type Access = { canManage: boolean; archived: boolean }

export function attendance(
  db: Firestore,
  authorize: (tx: Transaction) => Promise<Access | undefined>,
  bus: RepositoryEventBus<Transaction>,
  subject: string,
  input: AttendanceInput,
) {
  const { ownerId, repositoryId } = input
  const container = db.collection('repositories').doc(repositoryId).collection('attendanceOwners').doc(ownerId)
  const sessions = container.collection('attendanceSessions')
  const active = container.collection('active').doc(subject)
  if (input.action === 'list') {
    return db.runTransaction(async (tx) => {
      const access = await authorize(tx)
      if (!access) return { status: 'forbidden' } as const
      const pointer = await tx.get(active)
      const id: string | undefined = pointer.get('sessionId')
      const current = id ? (await tx.get(sessions.doc(id))).data() as AttendanceSession : null
      const member = access.canManage ? input.member : subject
      let visible = member ? sessions.where('subject', '==', member) : sessions
      if (input.from !== undefined) visible = visible.where('checkedInAt', '>=', input.from)
      if (input.until !== undefined) visible = visible.where('checkedInAt', '<', input.until)
      const snapshot = await tx.get(visible.orderBy('checkedInAt', 'desc').limit(50))
      return {
        status: 'ok', archived: access.archived, canManage: access.canManage,
        current, sessions: snapshot.docs.map((doc) => doc.data() as AttendanceSession),
      } as const
    }, { readOnly: true })
  }

  const eventId = createHash('sha256')
    .update(JSON.stringify(['attendance', repositoryId, ownerId, subject, input.requestId]))
    .digest('hex')
  const receipt = container.collection('receipts').doc(eventId)
  const now = Date.now()
  return db.runTransaction(async (tx) => {
    const access = await authorize(tx)
    if (!access) return { status: 'forbidden' } as const
    const existing = (await tx.get(receipt)).data()
    const requestedSession = input.action === 'check-out' ? input.sessionId : null
    if (existing) {
      return existing.action === input.action && existing.requestedSession === requestedSession
        ? { status: 'ok' } as const : { status: 'conflict' } as const
    }
    if (access.archived) return { status: 'conflict' } as const
    const currentId: string | undefined = (await tx.get(active)).get('sessionId')
    if (input.action === 'check-in') {
      if (currentId) return { status: 'conflict' } as const
      if (!(await tx.get(container)).exists) tx.create(container, { ownerId })
      tx.create(sessions.doc(eventId), { id: eventId, subject, checkedInAt: now, checkInLocation: input.location ?? null } satisfies AttendanceSession)
      tx.create(active, { sessionId: eventId })
    } else {
      if (currentId !== input.sessionId) return { status: 'conflict' } as const
      const current = (await tx.get(sessions.doc(currentId))).data() as AttendanceSession | undefined
      if (!current || current.subject !== subject || current.checkedOutAt !== undefined)
        return { status: 'conflict' } as const
      tx.update(sessions.doc(currentId), {
        checkedOutAt: Math.max(now, current.checkedInAt),
        checkOutLocation: input.location ?? null,
      })
      tx.delete(active)
    }
    const event: AttendanceEvent = {
      id: eventId, repositoryId, ownerId, actorId: subject, occurredAt: now,
      type: input.action === 'check-in' ? 'attendance.checked-in' : 'attendance.checked-out',
      sessionId: currentId ?? eventId,
    }
    tx.create(receipt, { action: input.action, requestedSession })
    bus.publish(tx, event)
    return { status: 'ok', event } as const
  }).then(async (result) => {
    if (result.status === 'ok' && result.event) await bus.dispatch(result.event)
    return { status: result.status }
  })
}
