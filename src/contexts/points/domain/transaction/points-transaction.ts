import { applyPointsDelta, type PointsAccount } from '../account/points-account.ts'

/** Every successful change appends one immutable transaction with the resulting balance. */
export interface PointsTransaction {
  id: string
  organizationId: string
  userId: string
  actorId: string
  type: 'grant' | 'deduct' | 'reverse'
  delta: number
  reason: string
  balanceAfter: number
  version: number
  occurredAt: number
  reversalOf?: string
}

/** Commands express intent rather than permitting direct balance updates. */
export type PointsChange =
  | { action: 'grant' | 'deduct'; requestId: string; amount: number; reason: string }
  | { action: 'reverse'; transactionId: string; reason: string }

/** Replays must match the original actor and intent; a different payload conflicts. */
export function matchesPointsIntent(
  record: PointsTransaction,
  command: PointsChange,
  actorId: string,
) {
  if (
    record.actorId !== actorId ||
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
) {
  const reason = command.reason.trim()
  if (!reason || reason !== command.reason || reason.length > 512) return
  let delta: number
  if (command.action === 'reverse') {
    if (
      !original ||
      original.id !== command.transactionId ||
      original.type === 'reverse' ||
      original.organizationId !== account.organizationId ||
      original.userId !== account.userId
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
    organizationId: account.organizationId,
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
