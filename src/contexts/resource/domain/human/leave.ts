import { isParticipationTime } from './participation.ts'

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
    ![from, until, requestedAt].every(isParticipationTime) ||
    from >= until
  )
    return { status: 'invalid' } as const
  return {
    status: 'ok',
    leave: { id, subject, from, until, requestedAt, status: 'pending' },
  } as const
}
