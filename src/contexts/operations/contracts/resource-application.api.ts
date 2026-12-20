export { resolveIssueEvidence } from '../application/resource-resolve-reference.query.ts'
export {
  writeFile,
  publishFileRevision,
  publishRepositoryFile,
} from '../application/resource-write-file.command.ts'
export { maxFileBytes } from './resource-public.api.ts'
export {
  downloadRevision,
  resolveFileRevision,
  readFiles,
} from '../application/resource-read-files.query.ts'

export {
  extractWorkItems,
  extractionWriter,
} from '../application/resource-extract-work-items.query.ts'
export { operateKnowledgeEntry } from '../application/resource-manage-knowledge-entry.command.ts'
export type {
  KnowledgeEntryCommand,
  ExpenseClaimCommand,
  ExpenseClaimReference,
} from './resource-public.api.ts'

export { applyConversationClaim } from '../application/resource-manage-conversation-expense.command.ts'

export { operatePersonalExpense } from '../application/resource-manage-personal-expense.command.ts'
export { operateBudget } from '../application/resource-operate-budget.command.ts'
export type { BudgetDependencies } from '../ports/outbound/resource-budget-dependencies.out-port.ts'
export { operateDisbursement } from '../application/resource-operate-disbursement.command.ts'
export { receiveCheckout } from '../application/resource-receive-checkout.handler.ts'
export type { DisbursementDependencies } from '../ports/outbound/resource-disbursement-dependencies.out-port.ts'
export { budgetGovernanceEnabled } from '../application/resource-budget-governance.query.ts'

/** Points use cases exposed to the trusted composition root. */

export {
  operatePoints,
  executeFinancialPoints,
  readFinancialPointsReceipt,
} from '../application/resource-operate-points.command.ts'
export type { PointsDependencies } from '../ports/outbound/resource-points-dependencies.out-port.ts'

export {
  repositoryExpenses,
  type MajorSubmission,
} from '../application/resource-repository-expenses.service.ts'
