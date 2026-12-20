import { isAttemptTime } from './repository-actions-attempt-timing.vo.ts'

/** One-shot user intent; the source Task remains the authority for the actual work. */
export type Appointment = Readonly<{
  id: string
  subject: string
  ownerId: string
  repositoryId: string
  ownerGeneration: number
  operation: 'project.task.create'
  title: string
  scheduledAt: number
  createdAt: number
  status: 'pending' | 'succeeded' | 'rejected' | 'cancelled'
  finishedAt?: number
  result?: 'ok' | 'invalid' | 'forbidden' | 'not-found' | 'conflict'
}>

export function isValidAppointmentTime(at: number, now: number) {
  return (
    Number.isSafeInteger(at) &&
    at >= 0 &&
    isAttemptTime(at) &&
    Number.isSafeInteger(now) &&
    now >= 0 &&
    isAttemptTime(now) &&
    at > now
  )
}

/** A terminal decision is immutable; the worker never executes before the requested instant. */
export function appointmentDecision(record: Appointment, now: number, allowed: boolean) {
  if (record.status !== 'pending') return 'unchanged'
  if (!Number.isSafeInteger(now) || now < 0 || !isAttemptTime(now)) return 'waiting'
  if (!isValidAppointmentTime(record.scheduledAt, record.createdAt)) return 'reject'
  if (now < record.scheduledAt) return 'waiting'
  return allowed ? 'execute' : 'reject'
}

export function sameAppointmentIntent(left: Appointment, right: Appointment) {
  return (
    left.subject === right.subject &&
    left.ownerId === right.ownerId &&
    left.repositoryId === right.repositoryId &&
    left.ownerGeneration === right.ownerGeneration &&
    left.title === right.title &&
    left.scheduledAt === right.scheduledAt
  )
}

type Scope = Pick<Appointment, 'ownerGeneration' | 'ownerId' | 'repositoryId' | 'subject'>

/** Replay precedes clock validation: a delivered request remains the same intent after its due date. */
export function scheduleAppointment(prior: Appointment | undefined, record: Appointment) {
  if (prior)
    return sameAppointmentIntent(prior, record)
      ? ({ status: 'ok', row: prior } as const)
      : ({ status: 'conflict' } as const)
  if (!isValidAppointmentTime(record.scheduledAt, record.createdAt))
    return { status: 'invalid' } as const
  return { status: 'ok', row: record } as const
}

export function cancelAppointment(record: Appointment | undefined, scope: Scope, now: number) {
  if (
    !record ||
    record.subject !== scope.subject ||
    record.ownerId !== scope.ownerId ||
    record.repositoryId !== scope.repositoryId ||
    record.ownerGeneration !== scope.ownerGeneration
  )
    return { status: 'not-found' } as const
  if (record.status === 'cancelled') return { status: 'ok', row: record } as const
  if (record.status !== 'pending') return { status: 'conflict' } as const
  return { status: 'ok', row: { ...record, status: 'cancelled', finishedAt: now } } as const
}

export function finishAppointment(
  record: Appointment,
  now: number,
  result: NonNullable<Appointment['result']>,
): Appointment {
  if (record.status !== 'pending') return record
  return { ...record, status: result === 'ok' ? 'succeeded' : 'rejected', finishedAt: now, result }
}
