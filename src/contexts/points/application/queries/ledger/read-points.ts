import type { PointsAccess, PointsStore } from '../../ports/out/ledger/points-store.ts'
import { issuerIdentity } from '../../../domain/program/points-program.ts'

/** Holders see their own account; enterprise managers see eligible or historical holders; delegates see no other holder's balance. */
export async function readPoints(
  userId: string,
  access: PointsAccess,
  store: PointsStore,
  beforeVersion?: number,
  balanceOnly = false,
) {
  const self = userId === access.actorId
  if (!self && !access.canManage && !access.canGrant && !access.canReadHistory)
    return { status: 'forbidden' } as const
  if (
    access.legacy &&
    (!access.member || !access.targetMember || (!self && !access.canReadHistory))
  )
    return { status: 'forbidden' } as const
  const program = await store.readProgram()
  const canRead = self || access.canManage || access.canReadHistory
  const account = program && canRead ? await store.readAccount(userId) : undefined
  // A former member can still view an existing enterprise wallet, but cannot open a new one.
  if (!access.targetMember && (!canRead || !account)) return { status: 'forbidden' } as const
  const records = account && !balanceOnly ? await store.listTransactions(userId, beforeVersion) : []
  const transactions = records.slice(0, 50)
  return {
    status: 'ok',
    program: program ?? null,
    account: canRead
      ? (account ?? { ...issuerIdentity(access.issuerId), userId, balance: 0, version: 0 })
      : null,
    transactions,
    nextCursor: records.length > 50 ? transactions.at(-1)!.version : null,
    canManage: access.canManage,
    canGrant: access.canManage || access.canGrant,
  } as const
}
