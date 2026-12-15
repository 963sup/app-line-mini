import { availableBudget, isBudgetValid } from '../budget/budget.ts'
import type { Budget, BudgetScope, CheckoutRate } from '../budget/budget.ts'

export type FixedEvidence = { fileId: string; revisionId: string }
export type Disbursement = BudgetScope & {
  id: string
  affiliationVersion: number
  ownerGeneration: number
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
}

/** Only a confirmed source movement may consume or restore the exact original allocation. */
export function changeConsumption(budget: Budget, delta: number): Budget | undefined {
  if (
    !isBudgetValid(budget) ||
    !Number.isSafeInteger(delta) ||
    delta === 0 ||
    delta > availableBudget(budget)
  )
    return
  const next = { ...budget, consumed: budget.consumed + delta, version: budget.version + 1 }
  return isBudgetValid(next) ? next : undefined
}

/** A claim already fixes its amount. Only an independent checkout approval can set one. */
export function approvalAmount(record: Disbursement, proposed?: number) {
  const amount =
    record.kind === 'checkout' ? proposed : proposed === undefined ? record.amount : undefined
  return amount && Number.isSafeInteger(amount) && amount > 0 ? amount : undefined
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
