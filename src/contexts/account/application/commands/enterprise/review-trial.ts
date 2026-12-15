import { changeVerification } from '../../../domain/enterprise/verification.ts'

/** One synthetic enterprise per trial. Approval records a result, never a grant. */
export type TrialCase = NonNullable<ReturnType<typeof changeVerification>>
export type TrialIntent =
  | { type: 'submit' | 'approve' | 'reject'; caseId: string }
  | { type: 'read' }
export type TrialParticipants = { owner: string; reviewer: string }

/** The host binds both test identities. Recheck the sender and case against the latest snapshot. */
export function reviewTrial(
  current: TrialCase | undefined,
  pair: TrialParticipants,
  sender: string,
  intent: TrialIntent,
) {
  const owner = sender === pair.owner
  if (!sender || pair.owner === pair.reviewer || (!owner && sender !== pair.reviewer)) return
  if (intent.type === 'read') return { status: current?.status ?? 'empty' } as const
  const actor = { uid: sender, effectiveOwner: owner, delegatedReviewer: !owner }
  const target = { id: 'enterprise:sample', generation: 'g1', evidenceRevision: 'r1' }
  const next = changeVerification(
    current,
    target,
    actor,
    intent.caseId,
    intent.type === 'reject'
      ? { type: 'reject', reason: '企業名稱與登記資料不符' }
      : { type: intent.type },
  )
  if (!next) return
  return { status: next.status, next }
}
