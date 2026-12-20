import { applyPointsDelta, matchesHolder } from './resource-financial-points-account.aggregate.ts'
import type { PointsAccount } from './resource-financial-points-account.aggregate.ts'
import type { PointsIssuer } from './resource-financial-points-program.aggregate.ts'

/** Every successful change appends one immutable transaction with the resulting balance. */
export type PointsTransaction = PointsIssuer &
  Readonly<{
    id: string
    sourceOrganizationId?: string
    userId: string
    actorId: string
    type: 'grant' | 'deduct' | 'reverse'
    delta: number
    reason: string
    balanceAfter: number
    version: number
    occurredAt: number
    reversalOf?: string
    financeIntentId?: string
  }>

/** Commands express intent rather than permitting direct balance updates. */
export type PointsChange =
  | { action: 'grant' | 'deduct'; requestId: string; amount: number; reason: string }
  | { action: 'reverse'; transactionId: string; reason: string }

/** Within one account, grants and deductions compete for a request ID.
 * A reversal is unique per original transaction even across different actors or retries.
 */
export function pointsReceiptIdentity(change: PointsChange) {
  return change.action === 'reverse'
    ? (['reverse', change.transactionId] as const)
    : (['request', change.requestId] as const)
}

/** Replays must match the original actor and intent; a different payload conflicts. */
export function matchesPointsIntent(
  record: PointsTransaction,
  command: PointsChange,
  actorId: string,
  sourceOrganizationId?: string,
  financeIntentId?: string,
) {
  if (
    record.financeIntentId !== financeIntentId ||
    record.actorId !== actorId ||
    record.sourceOrganizationId !== sourceOrganizationId ||
    record.type !== command.action ||
    record.reason !== command.reason
  )
    return false
  return command.action === 'reverse'
    ? record.reversalOf === command.transactionId
    : record.delta === (command.action === 'grant' ? command.amount : -command.amount)
}

/** A reversal compensates the exact original delta; reversals themselves cannot be reversed. */
export function recordPointsTransaction(
  account: PointsAccount,
  command: PointsChange,
  actorId: string,
  id: string,
  occurredAt: number,
  original?: PointsTransaction,
  sourceOrganizationId?: string,
  financeIntentId?: string,
) {
  const reason = command.reason.trim()
  if (!reason || reason !== command.reason || reason.length > 512) return
  let delta: number
  if (command.action === 'reverse') {
    if (
      !original ||
      original.id !== command.transactionId ||
      !(
        (original.type === 'grant' && original.delta > 0) ||
        (original.type === 'deduct' && original.delta < 0)
      ) ||
      original.financeIntentId !== financeIntentId ||
      !matchesHolder(original, account.enterpriseId, account.userId)
    )
      return
    delta = -original.delta
  } else {
    if (!Number.isSafeInteger(command.amount) || command.amount <= 0) return
    delta = command.action === 'grant' ? command.amount : -command.amount
  }
  const next = applyPointsDelta(account, delta)
  if (!next) return
  const transaction: PointsTransaction = {
    id,
    enterpriseId: account.enterpriseId,
    ...(sourceOrganizationId && { sourceOrganizationId }),
    ...(financeIntentId && { financeIntentId }),
    userId: account.userId,
    actorId,
    type: command.action,
    delta,
    reason,
    balanceAfter: next.balance,
    version: next.version,
    occurredAt,
    ...(command.action === 'reverse' ? { reversalOf: command.transactionId } : {}),
  }
  return { account: next, transaction }
}
