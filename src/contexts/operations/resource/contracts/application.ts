export { manageInventory } from '../application/commands/physical/manage-inventory.ts'
export { listInformation } from '../application/queries/information/list-information.ts'
export {
  resolveReference,
  resolveIssueEvidence,
} from '../application/queries/information/resolve-reference.ts'
export {
  writeFile,
  publishFileRevision,
  publishRepositoryFile,
} from '../application/commands/information/write-file.ts'
export { maxFileBytes, conversationClaimId } from './index.ts'
export {
  downloadRevision,
  resolveFileRevision,
  readFiles,
} from '../application/queries/information/read-files.ts'

export {
  extractWorkItems,
  extractionWriter,
} from '../application/queries/information/extract-work-items.ts'
export { operateKnowledgeEntry } from '../application/commands/information/manage-knowledge-entry.ts'
export type {
  KnowledgeEntryCommand,
  ExpenseClaimCommand,
  ExpenseClaimReference,
  ExpenseDraft,
  ExpenseCurrency,
} from './index.ts'
export {
  manageExpenseClaim,
  submitExpenseClaim,
} from '../application/commands/financial/manage-expense-claim.ts'

export {
  manageConversationExpense,
  applyConversationClaim,
} from '../application/commands/financial/manage-conversation-expense.ts'

export { expenseClaimRepositoryAccess } from '../application/services/financial/expense-claim-access.ts'
export { readPersonalExpenses } from '../application/queries/financial/read-personal-expenses.ts'
export { readExpenseClaims } from '../application/queries/financial/read-expense-claims.ts'
export type { ExpenseClaimRow } from '../application/queries/financial/read-expense-claims.ts'
export { summarizeApprovedClaims } from '../application/queries/financial/summarize-approved-claims.ts'
export {
  managePersonalExpense,
  operatePersonalExpense,
} from '../application/commands/financial/manage-personal-expense.ts'
export {
  operateBudget,
  type BudgetOperation,
} from '../application/commands/financial/operate-budget.ts'
export type { BudgetDependencies } from '../application/ports/out/financial/budget-dependencies.ts'
export {
  operateDisbursement,
  type DisbursementOperation,
} from '../application/commands/financial/operate-disbursement.ts'
export { receiveCheckout } from '../application/event-handlers/financial/receive-checkout.ts'
export type { DisbursementDependencies } from '../application/ports/out/financial/disbursement-dependencies.ts'
export { budgetGovernanceEnabled } from '../application/queries/financial/budget-governance.ts'

/** Points use cases exposed to the trusted composition root. */
export {
  createPointsProgram,
  changePointsAuthorization,
} from '../application/commands/financial/manage-points.ts'
export { readPoints } from '../application/queries/financial/read-points.ts'
export { isActiveAuthorization } from '../domain/financial/points/authorization/points-authorization.ts'
export {
  operatePoints,
  executeFinancialPoints,
  readFinancialPointsReceipt,
  type PointsOperation,
} from '../application/commands/financial/operate-points.ts'
export type { PointsDependencies } from '../application/ports/out/financial/points-dependencies.ts'

export {
  repositoryExpenses,
  type MajorSubmission,
} from '../application/services/financial/repository-expenses.ts'
