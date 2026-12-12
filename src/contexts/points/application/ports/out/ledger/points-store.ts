import type { PointsProgram } from '../../../../domain/program/points-program.ts'
import type { PointsAccount } from '../../../../domain/account/points-account.ts'
import type { PointsAuthorization } from '../../../../domain/authorization/points-authorization.ts'
import type {
  PointsChange,
  PointsTransaction,
} from '../../../../domain/transaction/points-transaction.ts'

/** All source facts, ledger and delegation changes share one native transaction. */
export interface PointsStore {
  readProgram(): Promise<PointsProgram | undefined>
  createProgram(program: PointsProgram): void
  readAccount(userId: string): Promise<PointsAccount | undefined>
  listTransactions(userId: string, beforeVersion?: number): Promise<PointsTransaction[]>
  transactionId(userId: string, change: PointsChange): string
  readTransaction(id: string): Promise<PointsTransaction | undefined>
  append(account: PointsAccount, transaction: PointsTransaction): void
  readAuthorization(organizationId: string): Promise<PointsAuthorization | undefined>
  saveAuthorization(value: PointsAuthorization): void
}

/** Only the composition root supplies current Account/IAM qualification. */
export interface PointsAccess {
  actorId: string
  issuerId: string
  sourceOrganizationId?: string
  affiliationVersion?: number
  canManage: boolean
  canGrant: boolean
  member: boolean
  targetMember: boolean
  legacy: boolean
  canReadHistory: boolean
}
