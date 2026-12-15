import { conversationClaimId } from './expense-claim.ts'
import type { ExpenseClaim, ExpenseClaimCommand } from './expense-claim.ts'

export type ExpenseDraft = {
  id: string
  sourceSubject: string
  title: string
  amount: string
  currency: string
  state: 'awaiting-evidence'
  version?: number
  receipt?: ExpenseClaim['evidence'] & { name: string }
}

export type PersonalExpenseDraft = ExpenseDraft & {
  currency: ExpenseClaim['currency']
  version: number
}

/** Keep the source decimal unchanged while validating the original currency and precision. */
export function validExpenseDraft(draft: ExpenseDraft) {
  return !!draft.title.trim() && expenseMinorUnits(draft.amount, draft.currency) !== undefined
}

/** Parse the source decimal into exact minor units without rounding. */
export function expenseMinorUnits(amount: string, currency: string) {
  const match = /^(?:[1-9]\d{0,8}|0)(\.\d{1,2})?$/u.exec(amount)
  if (!match || !/[1-9]/u.test(amount)) return
  if (currency === 'JPY') return match[1] ? undefined : Number(amount)
  if (currency !== 'TWD' && currency !== 'USD') return
  const [whole, fraction = ''] = amount.split('.')
  return Number(whole + fraction.padEnd(2, '0'))
}

/** Convert the confirmed decimal to the existing currency's integer minor-unit representation. */
export function expenseSubmission(
  draft: ExpenseDraft,
  scope: { ownerId: string; repositoryId: string },
  evidence: ExpenseClaim['evidence'],
): Extract<ExpenseClaimCommand, { action: 'submit' }> | undefined {
  if (!draft.title.trim() || draft.title.length > 512) return
  const { currency } = draft
  if (currency !== 'JPY' && currency !== 'USD' && currency !== 'TWD') return
  const amount = expenseMinorUnits(draft.amount, currency)
  if (amount === undefined) return
  return {
    ownerId: scope.ownerId,
    repositoryId: scope.repositoryId,
    id: conversationClaimId(draft.id),
    action: 'submit' as const,
    description: draft.title,
    amount,
    currency,
    evidence,
  }
}
