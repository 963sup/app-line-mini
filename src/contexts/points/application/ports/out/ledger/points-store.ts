import type { PointsProgram } from '../../../../domain/program/points-program.ts'
import type { PointsAccount } from '../../../../domain/account/points-account.ts'
import type {
  PointsChange,
  PointsTransaction,
} from '../../../../domain/transaction/points-transaction.ts'

/** The adapter binds all reads and writes to the same transaction as authorization. */
export interface PointsStore {
  readProgram(): Promise<PointsProgram | undefined>
  createProgram(program: PointsProgram): void
  readAccount(userId: string): Promise<PointsAccount | undefined>
  listTransactions(userId: string, beforeVersion?: number): Promise<PointsTransaction[]>
  transactionId(userId: string, change: PointsChange): string
  readTransaction(id: string): Promise<PointsTransaction | undefined>
  append(account: PointsAccount, transaction: PointsTransaction): void
}

/** IAM decisions and current Account facts are supplied by the composition root. */
export interface PointsAccess {
  actorId: string
  organizationId: string
  canManage: boolean
  member: boolean
  targetMember: boolean
}
