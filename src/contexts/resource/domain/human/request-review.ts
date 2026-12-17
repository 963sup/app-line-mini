const decisions = {
  approveLeave: ['leave', 'approved'],
  rejectLeave: ['leave', 'rejected'],
  cancelLeave: ['leave', 'cancelled'],
  approveCorrection: ['correction', 'approved'],
  rejectCorrection: ['correction', 'rejected'],
  cancelCorrection: ['correction', 'cancelled'],
} as const

type Decision = keyof typeof decisions

export function requiresReviewer(action: string) {
  return Object.hasOwn(decisions, action) && decisions[action as Decision][1] !== 'cancelled'
}

export function decideRequest(
  target: { subject: string; kind: string; status: string; requestedAt: number; until?: number },
  action: Decision,
  actor: { subject: string; canReview: boolean },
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
    now < target.requestedAt
  )
    return { status: 'conflict' } as const
  if (!Number.isSafeInteger(now) || now > 8.64e15) return { status: 'invalid' } as const
  return { status: 'ok', patch: { status, decidedBy: actor.subject, decidedAt: now } } as const
}
