import { isParticipationTime } from './workforce-working-time-time-interval.vo.ts'

const decisions = {
  approveLeave: ['leave', 'approved'],
  rejectLeave: ['leave', 'rejected'],
  cancelLeave: ['leave', 'cancelled'],
  approveCorrection: ['correction', 'approved'],
  rejectCorrection: ['correction', 'rejected'],
  cancelCorrection: ['correction', 'cancelled'],
} as const

type Decision = keyof typeof decisions
type RequestTarget = {
  subject: string
  kind: string
  status: string
  requestedAt: number
  until?: number
}
type RequestActor = { subject: string; canReview: boolean }

function isDecision(action: string): action is Decision {
  return Object.hasOwn(decisions, action)
}

export function requiresReviewer(action: string) {
  return isDecision(action) && decisions[action][1] !== 'cancelled'
}

export function decideRequest(
  target: RequestTarget,
  action: Decision,
  actor: RequestActor,
  now: number,
) {
  const [kind, status] = decisions[action]
  const self = actor.subject === target.subject
  if (!actor.subject.trim() || (requiresReviewer(action) ? self || !actor.canReview : !self))
    return { status: 'forbidden' } as const
  if (
    target.kind !== kind ||
    target.status !== 'pending' ||
    target.until === undefined ||
    !isParticipationTime(target.requestedAt) ||
    now < target.requestedAt
  )
    return { status: 'conflict' } as const
  if (!isParticipationTime(now)) return { status: 'invalid' } as const
  return { status: 'ok', patch: { status, decidedBy: actor.subject, decidedAt: now } } as const
}

/** Observe legal fresh decisions at this instant; a command must recheck the same policy. */
export function availableRequestDecisions(target: RequestTarget, actor: RequestActor, now: number) {
  return Object.keys(decisions).filter(
    (action): action is Decision =>
      isDecision(action) && decideRequest(target, action, actor, now).status === 'ok',
  )
}
