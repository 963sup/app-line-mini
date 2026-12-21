import type { ExpenseClaimInput } from './expense-claim/finance-operate-expense-claim.model'

export const budgetQueryScope = (subject: string) => ['finance.budget', subject] as const
export const disbursementQueryScope = (subject: string) =>
  ['finance.disbursement', subject] as const

/** Scope all Points cache entries by verified actor, then issuer and organization. */
export const pointsScope = (subject: string) => ['points.account.read', subject] as const

/** Personal projection shared by the source reader, its writers and access changes. */
export const userExpenseClaimsKey = (subject: string) =>
  ['finance.user-expense-claims', subject] as const

export const repositoryExpenseClaimsKey = (subject: string) =>
  ['finance.expenseClaim.list', subject] as const

export type ExpenseClaimScope = Pick<
  Extract<ExpenseClaimInput, { action: 'list' }>,
  'subject' | 'ownerId' | 'repositoryId'
>

export const expenseClaimListKey = (scope: ExpenseClaimScope) =>
  [...repositoryExpenseClaimsKey(scope.subject), scope] as const

const expenseSummaryScope = (scope: ExpenseClaimScope) =>
  ['finance.expenseClaim.summary', scope] as const

/** Approved totals depend on the set of references, regardless of order or repetition. */
export const expenseSummaryKey = (scope: ExpenseClaimScope, ids: ReadonlyArray<string>) =>
  [...expenseSummaryScope(scope), [...new Set(ids)].sort()] as const

/** A review may change any selection in this repository and the viewer's personal progress. */
export const expenseClaimViews = (scope: ExpenseClaimScope) =>
  [
    expenseClaimListKey(scope),
    expenseSummaryScope(scope),
    userExpenseClaimsKey(scope.subject),
  ] as const
