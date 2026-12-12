/** Only Points persistence adapters consume these storage contracts. */
export type { PointsStore, PointsAccess } from '../application/ports/out/ledger/points-store.ts'
export type { PointsProgram } from '../domain/program/points-program.ts'
export type { PointsAccount } from '../domain/account/points-account.ts'
export type { PointsChange, PointsTransaction } from '../domain/transaction/points-transaction.ts'
export type { PointsAuthorization } from '../domain/authorization/points-authorization.ts'
