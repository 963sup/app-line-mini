import type { PointsStore, PointsAccess } from '../../ports/out/ledger/points-store.ts'
import type { PointsChange } from '../../../domain/transaction/points-transaction.ts'
import {
  matchesPointsIntent,
  recordPointsTransaction,
} from '../../../domain/transaction/points-transaction.ts'
import { issuerIdentity } from '../../../domain/program/points-program.ts'
import { setPointsAuthorization } from '../../../domain/authorization/points-authorization.ts'

/** Only an effective enterprise owner can activate a new reward program. */
export async function createPointsProgram(
  name: string,
  access: PointsAccess,
  store: PointsStore,
  now: number,
) {
  if (access.legacy || !access.canManage || access.sourceOrganizationId)
    return { status: 'forbidden' } as const
  if (!name.trim() || name !== name.trim() || name.length > 120)
    return { status: 'invalid' } as const
  const existing = await store.readProgram()
  if (existing)
    return existing.name === name
      ? ({ status: 'ok', program: existing } as const)
      : ({ status: 'conflict' } as const)
  const program = {
    ...issuerIdentity(access.issuerId),
    name,
    createdAt: now,
    createdBy: access.actorId,
  }
  await store.createProgram(program)
  return { status: 'ok', program } as const
}

/** The enterprise owner explicitly delegates grant-only rights to a currently affiliated organization. */
export async function changePointsAuthorization(
  enabled: boolean,
  expectedVersion: number,
  access: PointsAccess,
  store: PointsStore,
  now: number,
) {
  if (
    access.legacy ||
    !access.canManage ||
    !access.sourceOrganizationId ||
    access.affiliationVersion === undefined
  )
    return { status: 'forbidden' } as const
  if (!(await store.readProgram())) return { status: 'not-found' } as const
  const previous = await store.readAuthorization(access.sourceOrganizationId)
  const authorization = setPointsAuthorization(
    access.issuerId,
    access.sourceOrganizationId,
    access.affiliationVersion,
    previous,
    expectedVersion,
    enabled,
    access.actorId,
    now,
  )
  if (!authorization) return { status: 'conflict' } as const
  if (authorization !== previous) await store.saveAuthorization(authorization)
  return { status: 'ok', authorization } as const
}

/** Check current authority before receipts. Delegates cannot deduct, reverse or inspect other holders' balances. */
export async function changePoints(
  userId: string,
  change: PointsChange,
  access: PointsAccess,
  store: PointsStore,
  now: number,
  financeIntentId?: string,
  budgetRequired = false,
) {
  if (
    access.legacy ||
    !access.targetMember ||
    !(access.canManage || (access.canGrant && change.action === 'grant'))
  )
    return { status: 'forbidden' } as const
  if (!(await store.readProgram())) return { status: 'not-found' } as const
  const id = store.transactionId(userId, change)
  const previous = await store.readTransaction(id)
  // A delegated receipt deliberately omits the unified balance and other sources' sequence.
  const result = (transaction: NonNullable<typeof previous>) =>
    access.canManage || access.actorId === userId
      ? ({ status: 'ok', transaction } as const)
      : ({
          status: 'ok',
          receipt: {
            id: transaction.id,
            delta: transaction.delta,
            sourceOrganizationId: transaction.sourceOrganizationId,
            occurredAt: transaction.occurredAt,
          },
        } as const)
  if (previous)
    return previous.enterpriseId === access.issuerId &&
      previous.userId === userId &&
      matchesPointsIntent(
        previous,
        change,
        access.actorId,
        access.sourceOrganizationId,
        financeIntentId,
      )
      ? result(previous)
      : ({ status: 'conflict' } as const)
  if (budgetRequired && !financeIntentId) return { status: 'forbidden' } as const
  const account = (await store.readAccount(userId)) ?? {
    ...issuerIdentity(access.issuerId),
    userId,
    balance: 0,
    version: 0,
  }
  const original =
    change.action === 'reverse' ? await store.readTransaction(change.transactionId) : undefined
  const next = recordPointsTransaction(
    account,
    change,
    access.actorId,
    id,
    now,
    original,
    access.sourceOrganizationId,
    financeIntentId,
  )
  if (!next) return { status: 'conflict' } as const
  await store.append(next.account, next.transaction)
  return result(next.transaction)
}
