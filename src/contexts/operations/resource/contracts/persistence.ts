export type {
  InventoryStore,
  InventoryReceipt,
} from '../application/ports/out/physical/inventory.ts'
export { isValidItem as validItem } from '../domain/physical/item.ts'
export { isInventoryChange } from '../domain/physical/record.ts'
export type { ReadFiles } from '../application/ports/out/information/read-files.ts'
export type { WriteFile } from '../application/ports/out/information/write-file.ts'
export type {
  FileRevision,
  FileSummary,
  KnowledgeEntry,
  ExpenseClaim,
  ExpenseDraft,
  PersonalExpenseDraft,
  Disbursement,
} from './index.ts'
export {
  fileRevisionVersion,
  filePublication,
  replayedFilePath,
  nextFileTitle,
  parentBudgetIdentity,
  type Budget,
  type BudgetIdentity,
} from './index.ts'
export type { KnowledgeEntryStore } from '../application/ports/out/information/knowledge-entry-store.ts'

export type { ExpenseClaimStore } from '../application/ports/out/financial/expense-claim-store.ts'

export type { ExpenseDraftStore } from '../application/ports/out/financial/expense-draft-store.ts'

export type {
  BudgetReceipt,
  BudgetStore,
} from '../application/ports/out/financial/budget-dependencies.ts'

export type { DisbursementStore } from '../application/ports/out/financial/disbursement-dependencies.ts'

/** Only Points persistence adapters consume these storage contracts. */
export type { PointsStore, PointsAccess } from '../application/ports/out/financial/points-store.ts'
export type { PointsProgram } from '../domain/financial/points/program/points-program.ts'
export type { PointsAccount } from '../domain/financial/points/account/points-account.ts'
export type {
  PointsChange,
  PointsTransaction,
} from '../domain/financial/points/transaction/points-transaction.ts'
export type { PointsAuthorization } from '../domain/financial/points/authorization/points-authorization.ts'
export { pointsReceiptIdentity } from '../domain/financial/points/transaction/points-transaction.ts'
