import {
  appointmentDecision,
  sameAppointmentIntent,
  validAppointmentTime,
} from '../../../domain/actions/appointment.ts'
import type { Appointment } from '../../../domain/actions/appointment.ts'

import type { AppointmentStore } from '../../ports/out/actions/appointment-store.ts'

type Scope = Pick<Appointment, 'subject' | 'ownerId' | 'repositoryId'>
type Intent = Scope &
  (
    | { action: 'list'; cursor?: string }
    | {
        action: 'create'
        expectedOwnerGeneration: number
        requestId: string
        operation: Appointment['operation']
        title: string
        scheduledAt: number
      }
    | { action: 'cancel'; expectedOwnerGeneration: number; id: string }
  )
type Access = { ownerGeneration: number; canRead: boolean; canWrite: boolean }
/** The caller binds all reads and writes to one native transaction attempt. */
export async function manageAppointment(
  subject: string,
  input: Intent,
  access: Access | undefined,
  store: AppointmentStore,
  now: number,
) {
  if (subject !== input.subject || !access?.canRead) return { status: 'forbidden' } as const
  const scope = {
    subject,
    ownerId: input.ownerId,
    repositoryId: input.repositoryId,
    ownerGeneration: access.ownerGeneration,
  }
  const matches = (record: Appointment) =>
    record.subject === subject &&
    record.ownerId === scope.ownerId &&
    record.repositoryId === scope.repositoryId &&
    record.ownerGeneration === scope.ownerGeneration
  if (input.action === 'list')
    return {
      status: 'ok' as const,
      ...(await store.list(scope, input.cursor)),
      canWrite: access.canWrite,
      ownerGeneration: access.ownerGeneration,
    }
  if (input.expectedOwnerGeneration !== access.ownerGeneration)
    return { status: 'conflict' } as const
  if (input.action === 'create') {
    if (!access.canWrite) return { status: 'forbidden' } as const
    const id = store.key([
      'appointment',
      scope.ownerId,
      scope.repositoryId,
      subject,
      input.requestId,
    ])
    const record: Appointment = {
      ...scope,
      id,
      operation: input.operation,
      title: input.title,
      scheduledAt: input.scheduledAt,
      createdAt: now,
      status: 'pending',
    }
    const prior = await store.read(id)
    if (prior)
      return sameAppointmentIntent(prior, record)
        ? { status: 'ok' as const, row: prior }
        : { status: 'conflict' as const }
    if (!validAppointmentTime(record.scheduledAt, now)) return { status: 'invalid' } as const
    store.create(record)
    return { status: 'ok' as const, row: record }
  }
  const record = await store.read(input.id)
  if (!record || !matches(record)) return { status: 'not-found' } as const
  if (record.status === 'cancelled') return { status: 'ok' as const, row: record }
  if (record.status !== 'pending') return { status: 'conflict' } as const
  const row: Appointment = { ...record, status: 'cancelled', finishedAt: now }
  store.save(row)
  return { status: 'ok' as const, row }
}

/** Source outcome and terminal appointment are written in the same transaction. A thrown
 * source/transport error aborts both and leaves the appointment due; a confirmed rejection is terminal. */
export async function executeAppointment(
  record: Appointment,
  now: number,
  allowed: boolean,
  store: AppointmentStore,
  execute: () => Promise<NonNullable<Appointment['result']>>,
) {
  const decision = appointmentDecision(record, now, allowed)
  if (decision === 'unchanged' || decision === 'waiting') return
  const result = decision === 'execute' ? await execute() : 'forbidden'
  store.save({
    ...record,
    status: result === 'ok' ? 'succeeded' : 'rejected',
    finishedAt: now,
    result,
  })
}
