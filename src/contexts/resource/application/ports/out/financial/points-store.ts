import type { PointsProgram } from '../../../../domain/financial/points/program/points-program.ts'
import type { PointsAccount } from '../../../../domain/financial/points/account/points-account.ts'
import type { PointsAuthorization } from '../../../../domain/financial/points/authorization/points-authorization.ts'
import type {
  PointsChange,
  PointsTransaction,
} from '../../../../domain/financial/points/transaction/points-transaction.ts'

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
  /** Legacy organization read policy only. */
  member?: boolean
  targetMember: boolean
  legacy: boolean
  canReadHistory: boolean
}
