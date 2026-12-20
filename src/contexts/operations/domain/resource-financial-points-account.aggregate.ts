import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import { issuerIdentity, matchesIssuer } from './resource-financial-points-program.aggregate.ts'
import type { PointsIssuer } from './resource-financial-points-program.aggregate.ts'

/** The version is also the sequential ledger position; the initial balance is zero. */
export type PointsAccount = PointsIssuer &
  Readonly<{
    userId: string
    balance: number
    version: number
  }>

/** The virtual zero balance used for both reads and the first movement. Does not persist a wallet. */
export function initialPointsAccount(issuerId: string, userId: string): PointsAccount {
  return { ...issuerIdentity(issuerId), userId, balance: 0, version: 0 }
}

/** Account snapshots and immutable entries share the same issuer and holder identity. */
export function matchesHolder(
  record: PointsIssuer & { userId: string },
  issuerId: string,
  userId: string,
) {
  return record.userId === userId && matchesIssuer(record, issuerId)
}

/** A balance transition never permits debt or unsafe integer arithmetic. */
export function applyPointsDelta(account: PointsAccount, delta: number): PointsAccount | undefined {
  const balance = account.balance + delta
  if (
    !Number.isSafeInteger(account.balance) ||
    account.balance < 0 ||
    !canAdvanceVersion(account.version) ||
    !Number.isSafeInteger(delta) ||
    delta === 0 ||
    !Number.isSafeInteger(balance) ||
    balance < 0
  )
    return
  return { ...account, balance, version: account.version + 1 }
}
