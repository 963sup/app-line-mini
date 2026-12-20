import { expenseMinorUnits, isExpenseCurrency } from './resource-financial-expense-amount.vo.ts'
import { conversationClaimId } from './resource-financial-expense-claim.aggregate.ts'
import type {
  ExpenseClaim,
  ExpenseClaimCommand,
} from './resource-financial-expense-claim.aggregate.ts'

export type ExpenseDraft = Readonly<{
  id: string
  sourceSubject: string
  title: string
  amount: string
  currency: string
  state: 'awaiting-evidence'
  version?: number
  receipt?: ExpenseClaim['evidence'] & { name: string }
}>

export type PersonalExpenseDraft = ExpenseDraft &
  Readonly<{
    currency: ExpenseClaim['currency']
    version: number
  }>

function isValidExpenseTitle(title: string) {
  return title.length <= 512 && title.trim().length > 0
}

/** Keep the source decimal unchanged while validating the original currency and precision. */
export function isValidExpenseDraft(draft: ExpenseDraft) {
  return (
    isValidExpenseTitle(draft.title) &&
    expenseMinorUnits(draft.amount, draft.currency) !== undefined
  )
}

/** Convert the confirmed decimal to the existing currency's integer minor-unit representation. */
export function expenseSubmission(
  draft: ExpenseDraft,
  scope: { ownerId: string; repositoryId: string },
  evidence: ExpenseClaim['evidence'],
): Extract<ExpenseClaimCommand, { action: 'submit' }> | undefined {
  if (!isValidExpenseTitle(draft.title)) return
  const { currency } = draft
  if (!isExpenseCurrency(currency)) return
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
