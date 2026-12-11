import {
  conversationClaimId,
  type ExpenseClaim,
  type ExpenseClaimCommand,
} from './expense-claim.ts'

export type ExpenseDraft = {
  id: string
  sourceSubject: string
  title: string
  amount: string
  currency: string
  state: 'awaiting-evidence'
}

/** Keep the source decimal unchanged while validating the original currency and precision. */
export function validExpenseDraft(draft: ExpenseDraft) {
  const amount = /^(?:[1-9]\d{0,8}|0)(\.\d{1,2})?$/u.exec(draft.amount)
  return (
    draft.title.trim().length > 0 &&
    ['TWD', 'USD', 'JPY'].includes(draft.currency) &&
    !!amount &&
    (draft.currency !== 'JPY' || !amount[1]) &&
    /[1-9]/u.test(draft.amount)
  )
}

/** Convert the confirmed decimal to the existing currency's integer minor-unit representation. */
export function expenseSubmission(
  draft: ExpenseDraft,
  scope: { ownerId: string; repositoryId: string },
  evidence: ExpenseClaim['evidence'],
): Extract<ExpenseClaimCommand, { action: 'submit' }> | undefined {
  if (!validExpenseDraft(draft) || draft.title.length > 512) return
  const [whole, fraction = ''] = draft.amount.split('.')
  const currency = draft.currency
  if (currency !== 'JPY' && currency !== 'USD' && currency !== 'TWD') return
  const amount = currency === 'JPY' ? Number(whole) : Number(whole + fraction.padEnd(2, '0'))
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
