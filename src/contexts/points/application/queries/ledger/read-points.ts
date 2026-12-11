import type { PointsAccess, PointsStore } from '../../ports/out/ledger/points-store.ts'

/** Disclose only a current member's own ledger, or one explicitly inspected by an effective Owner. */
export async function readPoints(
  userId: string,
  access: PointsAccess,
  store: PointsStore,
  beforeVersion?: number,
) {
  if (!access.member || !access.targetMember || (userId !== access.actorId && !access.canManage))
    return { status: 'forbidden' } as const
  const program = await store.readProgram()
  const account = program ? await store.readAccount(userId) : undefined
  const records = account ? await store.listTransactions(userId, beforeVersion) : []
  const transactions = records.slice(0, 50)
  return {
    status: 'ok',
    program: program ?? null,
    account: account ?? { organizationId: access.organizationId, userId, balance: 0, version: 0 },
    transactions,
    nextCursor: records.length > 50 ? transactions.at(-1)!.version : null,
    canManage: access.canManage,
  } as const
}
