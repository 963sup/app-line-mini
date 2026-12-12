import type { PointsIssuer } from '../program/points-program.ts'

/** The version is also the sequential ledger position; the initial balance is zero. */
export type PointsAccount = PointsIssuer & {
  userId: string
  balance: number
  version: number
}

/** A balance transition never permits debt or unsafe integer arithmetic. */
export function applyPointsDelta(account: PointsAccount, delta: number): PointsAccount | undefined {
  const balance = account.balance + delta
  const version = account.version + 1
  if (
    !Number.isSafeInteger(account.balance) ||
    account.balance < 0 ||
    !Number.isSafeInteger(account.version) ||
    account.version < 0 ||
    !Number.isSafeInteger(delta) ||
    delta === 0 ||
    !Number.isSafeInteger(balance) ||
    balance < 0 ||
    !Number.isSafeInteger(version)
  )
    return
  return { ...account, balance, version }
}
