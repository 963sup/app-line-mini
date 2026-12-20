export type {
  InventoryStore,
  InventoryReceipt,
} from '../ports/outbound/resource-inventory.out-port.ts'
export { isValidItem as validItem } from '../domain/resource-physical-item.aggregate.ts'
export { isInventoryChange } from '../domain/resource-physical-record.entity.ts'
export type { ReadFiles } from '../ports/outbound/resource-read-files.out-port.ts'
export type { WriteFile } from '../ports/outbound/resource-write-file.out-port.ts'
export type {
  FileRevision,
  FileSummary,
  KnowledgeEntry,
  ExpenseClaim,
  ExpenseDraft,
  PersonalExpenseDraft,
  Disbursement,
} from './resource-public.api.ts'
export {
  fileRevisionVersion,
  filePublication,
  nextFileTitle,
  parentBudgetIdentity,
  type Budget,
  type BudgetIdentity,
} from './resource-public.api.ts'
export type { KnowledgeEntryStore } from '../domain/resource-information-knowledge-entry.repository.ts'

export type { ExpenseClaimStore } from '../ports/outbound/resource-expense-claim-store.out-port.ts'

export type { ExpenseDraftStore } from '../ports/outbound/resource-expense-draft-store.out-port.ts'

export type {
  BudgetReceipt,
  BudgetStore,
} from '../ports/outbound/resource-budget-dependencies.out-port.ts'

export type { DisbursementStore } from '../ports/outbound/resource-disbursement-dependencies.out-port.ts'

/** Only Points persistence adapters consume these storage contracts. */
export type { PointsStore } from '../domain/resource-financial-points.repository.ts'
export type { PointsProgram } from '../domain/resource-financial-points-program.aggregate.ts'
export type { PointsAccount } from '../domain/resource-financial-points-account.aggregate.ts'
export type { PointsTransaction } from '../domain/resource-financial-points-transaction.entity.ts'
export type { PointsAuthorization } from '../domain/resource-financial-points-authorization.policy.ts'
export { pointsReceiptIdentity } from '../domain/resource-financial-points-transaction.entity.ts'
