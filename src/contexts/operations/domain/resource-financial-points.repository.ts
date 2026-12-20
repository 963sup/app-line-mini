import type { PointsProgram } from './resource-financial-points-program.aggregate.ts'
import type { PointsAccount } from './resource-financial-points-account.aggregate.ts'
import type { PointsAuthorization } from './resource-financial-points-authorization.policy.ts'
import type {
  PointsChange,
  PointsTransaction,
} from './resource-financial-points-transaction.entity.ts'

/** Every read and write joins the supplied unit of work. The adapter never commits independently. */
export interface PointsStore {
  readProgram: () => Promise<PointsProgram | undefined>
  createProgram: (program: PointsProgram) => void | Promise<void>
  readAccount: (userId: string) => Promise<PointsAccount | undefined>
  listTransactions: (userId: string, beforeVersion?: number) => Promise<Array<PointsTransaction>>
  transactionId: (userId: string, change: PointsChange) => string
  readTransaction: (id: string) => Promise<PointsTransaction | undefined>
  /** Insert the immutable receipt and update the resulting account atomically; duplicate IDs must fail. */
  append: (account: PointsAccount, transaction: PointsTransaction) => void | Promise<void>
  readAuthorization: (organizationId: string) => Promise<PointsAuthorization | undefined>
  saveAuthorization: (value: PointsAuthorization) => void | Promise<void>
}
