import type { PointsProgram } from '../domain/resource-financial-points-program.model.ts'
import type { PointsAccount } from '../domain/resource-financial-points-account.model.ts'
import type { PointsAuthorization } from '../domain/resource-financial-points-authorization.policy.ts'
import type {
  PointsChange,
  PointsTransaction,
} from '../domain/resource-financial-points-transaction.model.ts'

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

/** Points-specific decisions derived from current Account/IAM facts within the same unit of work. */
export interface PointsAccess {
  actorId: string
  issuerId: string
  sourceOrganizationId?: string
  affiliationVersion?: number
  canManage: boolean
  canGrant: boolean
  targetMember: boolean
}
