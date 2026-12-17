import { canAdvanceVersion } from '../../../../../../core/resource/version.ts'
import { matchesIssuer } from '../program/points-program.ts'
import type { PointsIssuer } from '../program/points-program.ts'

/** The version is also the sequential ledger position; the initial balance is zero. */
export type PointsAccount = PointsIssuer & {
  userId: string
  balance: number
  version: number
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
