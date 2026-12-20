import type { Enterprise } from './organization-account-enterprise.entity.ts'

/** Synthetic P0 inputs only. The source must issue fresh identities on recreation and evidence changes. */
type Target = Pick<Enterprise, 'id'> & { generation: string; evidenceRevision: string }
type Actor = { uid: string; effectiveOwner: boolean; delegatedReviewer: boolean }
type Action = { type: 'submit' | 'withdraw' | 'approve' } | { type: 'reject'; reason: string }
type Application = {
  target: Target
  applicant: string
  caseId: string
} & (
  | { status: 'pending' }
  | { status: 'withdrawn' | 'approved'; actor: string }
  | { status: 'rejected'; actor: string; reason: string }
)

function sameEnterprise(a: Target, b: Target) {
  return a.id === b.id && a.generation === b.generation
}

/** Check applicability after an authorized read. A historical decision grants no permissions. */
function verificationApplies(current: Application, target: Target) {
  return (
    current.status === 'approved' &&
    sameEnterprise(current.target, target) &&
    current.target.evidenceRevision === target.evidenceRevision
  )
}

/**
 * P0 single-enterprise transition. Takes the latest case and current trusted eligibility
 * for this target. A null result means no write. The caller owns unique IDs, history,
 * transactional rereads and replay protection. No public or persistent entry point.
 */
export function changeVerification(
  current: Application | undefined,
  target: Target,
  actor: Actor,
  caseId: string,
  action: Action,
): Application | null {
  if (
    !actor.uid.trim() ||
    !caseId.trim() ||
    !target.id.trim() ||
    !target.generation.trim() ||
    !target.evidenceRevision.trim()
  )
    return null
  if (current && !sameEnterprise(current.target, target)) return null
  if (action.type === 'submit') {
    if (
      !actor.effectiveOwner ||
      current?.caseId === caseId ||
      current?.status === 'pending' ||
      (current && verificationApplies(current, target))
    )
      return null
    return { target: { ...target }, applicant: actor.uid, caseId, status: 'pending' }
  }
  if (current?.status !== 'pending' || current.caseId !== caseId) return null
  if (action.type === 'withdraw') {
    return actor.effectiveOwner ? { ...current, status: 'withdrawn', actor: actor.uid } : null
  }
  if (!actor.delegatedReviewer || actor.effectiveOwner || actor.uid === current.applicant)
    return null
  if (action.type === 'approve' && current.target.evidenceRevision === target.evidenceRevision) {
    return { ...current, status: 'approved', actor: actor.uid }
  }
  if (action.type === 'reject' && action.reason.trim()) {
    return { ...current, status: 'rejected', actor: actor.uid, reason: action.reason.trim() }
  }
  return null
}

/** Pending decisions notify the assigned reviewer; all decisions return to the applicant. */
export function trialRecipient(pair: { owner: string; reviewer: string }, status: string) {
  return status === 'pending' ? pair.reviewer : pair.owner
}

/** The sandbox has exactly two configured identities. Unrecognized senders cannot inspect it. */
export function isTrialParticipant(pair: { owner: string; reviewer: string }, sender: string) {
  return sender === pair.owner || sender === pair.reviewer
}
