export type {
  InventoryStore,
  InventoryReceipt,
} from '../application/resource-inventory.out-port.ts'
export { isValidItem as validItem } from '../domain/resource-physical-item.model.ts'
export { isInventoryChange } from '../domain/resource-physical-record.model.ts'
export type { ReadFiles } from '../application/resource-read-files.out-port.ts'
export type { WriteFile } from '../application/resource-write-file.out-port.ts'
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
export type { KnowledgeEntryStore } from '../application/resource-knowledge-entry-store.out-port.ts'

export type { ExpenseClaimStore } from '../application/resource-expense-claim-store.out-port.ts'

export type { ExpenseDraftStore } from '../application/resource-expense-draft-store.out-port.ts'

export type {
  BudgetReceipt,
  BudgetStore,
} from '../application/resource-budget-dependencies.out-port.ts'

export type { DisbursementStore } from '../application/resource-disbursement-dependencies.out-port.ts'

/** Only Points persistence adapters consume these storage contracts. */
export type { PointsStore } from '../application/resource-points-store.out-port.ts'
export type { PointsProgram } from '../domain/resource-financial-points-program.model.ts'
export type { PointsAccount } from '../domain/resource-financial-points-account.model.ts'
export type { PointsTransaction } from '../domain/resource-financial-points-transaction.model.ts'
export type { PointsAuthorization } from '../domain/resource-financial-points-authorization.policy.ts'
export { pointsReceiptIdentity } from '../domain/resource-financial-points-transaction.model.ts'
