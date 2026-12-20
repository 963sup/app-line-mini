import {
  canAdvanceVersion,
  isImmediateVersionSuccessor,
} from '../../../core/resource/resource-version.core.ts'
import { isPositivePoints } from './resource-financial-receipt.vo.ts'
import type { FixedFileReference } from './resource-information-asset.vo.ts'
import type { BudgetIdentity, CheckoutRate } from './resource-financial-budget.aggregate.ts'

export type FixedEvidence = FixedFileReference
export type Disbursement = BudgetIdentity &
  Readonly<{
    id: string
    kind: 'claim' | 'reward' | 'checkout'
    interval?: { checkedInAt: number; checkedOutAt: number }
    estimate?: CheckoutRate & { suggestedPoints: number | null }
    beneficiaryId: string
    submittedBy: string
    /** Null only before a checkout has an approved quantity. */
    amount: number | null
    reason: string
    evidence?: FixedEvidence
    state: 'pending' | 'rejected' | 'withdrawn' | 'executed' | 'reversed'
    version: number
    submittedAt: number
    decidedBy?: string
    decidedAt?: number
    transactionId?: string
    reversedBy?: string
    reversalId?: string
    reversalReason?: string
    reversedAt?: number
  }>

/** A claim already fixes its amount. Only an independent checkout approval can set one. */
export function approvalAmount(record: Disbursement, proposed?: number) {
  const amount =
    record.kind === 'checkout' ? proposed : proposed === undefined ? record.amount : undefined
  return isPositivePoints(amount) ? amount : undefined
}

/** Use complete server-observed intervals. BigInt avoids rounding near the safe-integer boundary.
 * An unrepresentable estimate must never block creation of a manual review.
 */
export function checkoutEstimate(rate: CheckoutRate, elapsedMs: number) {
  const intervals = BigInt(elapsedMs) / (BigInt(rate.intervalMinutes) * 60_000n)
  const points = intervals * BigInt(rate.points)
  return {
    ...rate,
    suggestedPoints: points > BigInt(Number.MAX_SAFE_INTEGER) ? null : Number(points),
  }
}

/** Canonical financial reason. A source use case still checks authority and evidence. */
export function isValidDisbursementReason(reason: string) {
  return Boolean(reason.trim() && reason === reason.trim() && reason.length <= 512)
}

/** The caller has located the original claimant and scope. Withdrawal needs no new grant. */
export function planDisbursementWithdrawal(
  current: Disbursement,
  actor: string,
  version: number,
  now: number,
) {
  if (current.kind !== 'claim' || current.submittedBy !== actor)
    return { status: 'forbidden' } as const
  if (
    current.state === 'withdrawn' &&
    current.decidedBy === actor &&
    isImmediateVersionSuccessor(current.version, version)
  )
    return { status: 'replay', record: current } as const
  if (
    current.state !== 'pending' ||
    current.version !== version ||
    !canAdvanceVersion(current.version)
  )
    return { status: 'conflict' } as const
  return {
    status: 'ready',
    record: {
      ...current,
      state: 'withdrawn' as const,
      version: current.version + 1,
      decidedBy: actor,
      decidedAt: now,
    },
  } as const
}

/** Plan a review; an executed plan is not a fact until the source commits its Points receipt. */
export function planDisbursementReview(
  current: Disbursement,
  actor: string,
  input: { action: 'approve' | 'reject'; version: number; amount?: number },
  now: number,
) {
  if (
    (current.kind !== 'checkout' && current.kind !== 'claim') ||
    current.submittedBy === actor ||
    current.beneficiaryId === actor
  )
    return { status: 'forbidden' } as const
  const amount = input.action === 'approve' ? approvalAmount(current, input.amount) : current.amount
  if (amount === undefined) return { status: 'invalid' } as const
  const state: Disbursement['state'] = input.action === 'approve' ? 'executed' : 'rejected'
  if (
    current.state === state &&
    current.amount === amount &&
    current.decidedBy === actor &&
    isImmediateVersionSuccessor(current.version, input.version)
  )
    return { status: 'replay', record: current } as const
  if (
    current.state !== 'pending' ||
    current.version !== input.version ||
    !canAdvanceVersion(current.version)
  )
    return { status: 'conflict' } as const
  return {
    status: 'ready',
    record: {
      ...current,
      amount,
      state,
      version: current.version + 1,
      decidedBy: actor,
      decidedAt: now,
    },
  } as const
}

/** Plan a reversal of one confirmed grant. Source proof and receipt remain mandatory before commit. */
export function planDisbursementReversal(
  current: Disbursement,
  actor: string,
  input: { version: number; reason: string },
  now: number,
) {
  if (current.state === 'reversed')
    return current.reversedBy === actor &&
      isImmediateVersionSuccessor(current.version, input.version) &&
      current.reversalReason === input.reason
      ? ({ status: 'replay', record: current } as const)
      : ({ status: 'conflict' } as const)
  if (
    current.state !== 'executed' ||
    current.amount === null ||
    current.version !== input.version ||
    !current.transactionId ||
    !canAdvanceVersion(current.version)
  )
    return { status: 'conflict' } as const
  if (!isValidDisbursementReason(input.reason)) return { status: 'invalid' } as const
  return {
    status: 'ready',
    amount: current.amount,
    transactionId: current.transactionId,
    record: {
      ...current,
      state: 'reversed' as const,
      version: current.version + 1,
      reversedBy: actor,
      reversedAt: now,
      reversalReason: input.reason,
    },
  } as const
}
