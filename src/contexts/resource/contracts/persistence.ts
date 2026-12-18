import type {
  ParticipationCommand,
  ParticipationQuery,
} from '../application/ports/out/human/participation.ts'
import type {
  Access,
  ActivityInput,
  ActivityResult,
  ActivityWrite,
  CheckInOutEvent,
} from './activity.ts'

export type { GroupCheckInRecord } from '../domain/human/group-check-in.ts'
export type {
  Access,
  ActivityScope,
  ActivityWrite,
  ActivityInput,
  CheckInSession,
} from './activity.ts'
export type {
  ParticipationCommand,
  ParticipationQuery,
  ParticipationSource,
} from '../application/ports/out/human/participation.ts'

export type ParticipationHandlers = {
  readParticipation: (
    source: ParticipationQuery,
    subject: string,
    input: Extract<ActivityInput, { action: 'list' | 'participation' }>,
    access: Access,
  ) => Promise<Extract<ActivityResult, { status: 'ok' }> | { status: 'conflict' | 'forbidden' }>
  recordParticipation: (
    source: ParticipationCommand,
    subject: string,
    input: ActivityWrite,
    access: Access,
    now: number,
  ) => Promise<
    | { status: 'ok'; event?: CheckInOutEvent }
    | { status: 'conflict' | 'location-required' | 'outside-geofence' | 'location-inaccurate' }
  >
}
export type { HumanRecords } from '../application/ports/out/human/human-records.ts'
export type {
  InventoryStore,
  InventoryReceipt,
} from '../application/ports/out/physical/inventory.ts'
export { isValidItem as validItem } from '../domain/physical/item.ts'
export { isInventoryChange } from '../domain/physical/record.ts'

export type { ReadFiles } from '../application/ports/out/information/read-files.ts'
export type { WriteFile } from '../application/ports/out/information/write-file.ts'
export type { FileRevision, FileSummary } from './index.ts'
export { fileRevisionVersion, filePublication, replayedFilePath, nextFileTitle } from './index.ts'
export type { KnowledgeEntryStore } from '../application/ports/out/information/knowledge-entry-store.ts'
export type { KnowledgeEntry } from './index.ts'
export type { ExpenseClaimStore } from '../application/ports/out/financial/expense-claim-store.ts'
export type { ExpenseClaim } from './index.ts'
export type { ExpenseDraftStore } from '../application/ports/out/financial/expense-draft-store.ts'
export type { ExpenseDraft, PersonalExpenseDraft } from './index.ts'
export { parentBudgetIdentity, type Budget, type BudgetIdentity } from './index.ts'
export type {
  BudgetReceipt,
  BudgetStore,
} from '../application/ports/out/financial/budget-dependencies.ts'
export type { Disbursement } from './index.ts'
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

export type { ActiveCheckIn } from '../domain/human/participation.ts'
export { pointsReceiptIdentity } from '../domain/financial/points/transaction/points-transaction.ts'
