import { mayChangePoints } from '../../../domain/financial/points/authorization/points-authorization.ts'
import type { PointsAccess, PointsStore } from '../../ports/out/financial/points-store.ts'
import {
  initialPointsAccount,
  matchesHolder,
} from '../../../domain/financial/points/account/points-account.ts'
import { matchesIssuer } from '../../../domain/financial/points/program/points-program.ts'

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
  if (program && !matchesIssuer(program, access.issuerId)) return { status: 'conflict' } as const
  const canRead = self || access.canManage || access.canReadHistory
  const account = program && canRead ? await store.readAccount(userId) : undefined
  if (account && !matchesHolder(account, access.issuerId, userId))
    return { status: 'conflict' } as const
  // A former member can still view an existing enterprise wallet, but cannot open a new one.
  if (!access.targetMember && (!canRead || !account)) return { status: 'forbidden' } as const
  const records = account && !balanceOnly ? await store.listTransactions(userId, beforeVersion) : []
  if (!records.every((row) => matchesHolder(row, access.issuerId, userId)))
    return { status: 'conflict' } as const
  const transactions = records.slice(0, 50)
  return {
    status: 'ok',
    program: program ?? null,
    account: canRead ? (account ?? initialPointsAccount(access.issuerId, userId)) : null,
    transactions,
    nextCursor: records.length > 50 ? transactions.at(-1)!.version : null,
    canManage: access.canManage,
    canGrant: mayChangePoints('grant', access),
  } as const
}
