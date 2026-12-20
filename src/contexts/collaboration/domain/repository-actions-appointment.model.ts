import { isAttemptTime } from './repository-actions-attempt-timing.model.ts'

/** One-shot user intent; the source Task remains the authority for the actual work. */
export type Appointment = {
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
}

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
