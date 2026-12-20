import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import {
  appointmentDecision,
  isValidAppointmentTime,
  sameAppointmentIntent,
} from '../domain/repository-actions-appointment.model.ts'
import type { Appointment } from '../domain/repository-actions-appointment.model.ts'

import type { AppointmentStore } from './repository-appointment-store.out-port.ts'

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
    if (!isValidAppointmentTime(record.scheduledAt, now)) return { status: 'invalid' } as const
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

type AppointmentSources = {
  work: UnitOfWork
  store: (scope: TransactionScope) => AppointmentStore
  repository: (
    scope: TransactionScope,
    id: string,
    subject: string,
  ) => Promise<
    | {
        ownerId: string
        ownerGeneration: number
        archived: boolean
        ownerAccess?: { canManage: boolean }
      }
    | undefined
  >
  taskAccess: (current: {
    canManage: boolean
    archived: boolean
  }) => Pick<Access, 'canRead' | 'canWrite'>
}
async function appointmentAccess(
  sources: AppointmentSources,
  scope: TransactionScope,
  subject: string,
  ownerId: string,
  repositoryId: string,
) {
  const source = await sources.repository(scope, repositoryId, subject)
  if (!source || source.ownerId !== ownerId) return
  return {
    ...sources.taskAccess({
      canManage: source.ownerAccess?.canManage === true,
      archived: source.archived,
    }),
    ownerGeneration: source.ownerGeneration,
  }
}

export function operateAppointment(
  subject: string,
  input: Intent,
  now: number,
  sources: AppointmentSources,
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  return sources.work.run(async (scope) =>
    manageAppointment(
      subject,
      input,
      await appointmentAccess(sources, scope, subject, input.ownerId, input.repositoryId),
      sources.store(scope),
      now,
    ),
  )
}

/** Each retry re-reads owner generation and current write authority before creating the task.
 * Confirmed rejections are terminal. A thrown failure aborts both writes and remains due. */
export async function runDueAppointments(
  now: number,
  sources: AppointmentSources & {
    due: (now: number) => Promise<ReadonlyArray<string>>
    enabled: (subject: string) => Promise<boolean>
    createTask: (
      scope: TransactionScope,
      input: Scope & { action: 'create'; id: string; title: string; date: null },
    ) => Promise<NonNullable<Appointment['result']>>
    failure: (id: string, error: unknown) => void
  },
) {
  const ids = await sources.due(now)
  let failed = 0
  for (const id of ids) {
    try {
      await sources.work.run(async (scope) => {
        const store = sources.store(scope)
        const record = await store.read(id)
        if (!record || record.status !== 'pending' || record.scheduledAt > now) return
        const current = await appointmentAccess(
          sources,
          scope,
          record.subject,
          record.ownerId,
          record.repositoryId,
        )
        const allowed =
          !!current?.canWrite &&
          current.ownerGeneration === record.ownerGeneration &&
          (await sources.enabled(record.subject))
        await executeAppointment(record, now, allowed, store, () =>
          sources.createTask(scope, {
            subject: record.subject,
            ownerId: record.ownerId,
            repositoryId: record.repositoryId,
            action: 'create',
            id: record.id,
            title: record.title,
            date: null,
          }),
        )
      })
    } catch (error) {
      sources.failure(id, error)
      failed++
    }
  }
  return failed
}
