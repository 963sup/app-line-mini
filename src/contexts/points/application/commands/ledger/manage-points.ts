import type { PointsStore, PointsAccess } from '../../ports/out/ledger/points-store.ts'
import type { PointsChange } from '../../../domain/transaction/points-transaction.ts'
import {
  matchesPointsIntent,
  recordPointsTransaction,
} from '../../../domain/transaction/points-transaction.ts'

/** Organization Owners explicitly activate their one reward program; reads never create it. */
export async function createPointsProgram(
  name: string,
  access: PointsAccess,
  store: PointsStore,
  now: number,
) {
  if (!access.member || !access.canManage) return { status: 'forbidden' } as const
  if (!name.trim() || name !== name.trim() || name.length > 120)
    return { status: 'invalid' } as const
  const existing = await store.readProgram()
  if (existing)
    return existing.name === name
      ? ({ status: 'ok', program: existing } as const)
      : ({ status: 'conflict' } as const)
  const program = {
    organizationId: access.organizationId,
    name,
    createdAt: now,
    createdBy: access.actorId,
  }
  store.createProgram(program)
  return { status: 'ok', program } as const
}

/** Revalidate authority before looking up receipts, even when replaying a committed intent. */
export async function changePoints(
  userId: string,
  change: PointsChange,
  access: PointsAccess,
  store: PointsStore,
  now: number,
) {
  if (!access.member || !access.canManage || !access.targetMember)
    return { status: 'forbidden' } as const
  if (!(await store.readProgram())) return { status: 'not-found' } as const
  const id = store.transactionId(userId, change)
  const previous = await store.readTransaction(id)
  if (previous) {
    return previous.organizationId === access.organizationId &&
      previous.userId === userId &&
      matchesPointsIntent(previous, change, access.actorId)
      ? ({ status: 'ok', transaction: previous } as const)
      : ({ status: 'conflict' } as const)
  }
  const account = (await store.readAccount(userId)) ?? {
    organizationId: access.organizationId,
    userId,
    balance: 0,
    version: 0,
  }
  const original =
    change.action === 'reverse' ? await store.readTransaction(change.transactionId) : undefined
  const next = recordPointsTransaction(account, change, access.actorId, id, now, original)
  if (!next) return { status: 'conflict' } as const
  store.append(next.account, next.transaction)
  return { status: 'ok', transaction: next.transaction } as const
}
