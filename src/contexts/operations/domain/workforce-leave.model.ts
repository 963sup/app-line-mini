import {
  intervalDuration,
  isParticipationTime,
} from './workforce-working-time-time-interval.model.ts'

type LeaveRequest = {
  id: string
  subject: string
  from: number
  until: number
  requestedAt: number
}

export function requestLeave(request: LeaveRequest) {
  const { id, subject, from, until, requestedAt } = request
  if (
    !id.trim() ||
    !subject.trim() ||
    !isParticipationTime(requestedAt) ||
    !intervalDuration(request)
  )
    return { status: 'invalid' } as const
  return {
    status: 'ok',
    leave: { id, subject, from, until, requestedAt, status: 'pending' },
  } as const
}
