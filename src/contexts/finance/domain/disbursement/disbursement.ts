import { availableBudget, isBudgetValid, type Budget, type BudgetScope } from '../budget/budget.ts'

export type FixedEvidence = { fileId: string; revisionId: string }
export type Disbursement = BudgetScope & {
  id: string
  affiliationVersion: number
  ownerGeneration: number
  kind: 'claim' | 'reward'
  beneficiaryId: string
  submittedBy: string
  amount: number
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
