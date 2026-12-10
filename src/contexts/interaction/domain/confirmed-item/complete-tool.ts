import type { Conversation } from '../conversation/conversation.ts'
import { confirmedTools, type Tool } from './confirmed-tools.ts'

/** Completion is scoped to the policy and source revision. Retries preserve the first timestamp. */
export function completeTool(
  record: Conversation,
  intent: { origin: Tool['origin']; itemId: string; sourceVersion: number; policyId: string },
  now: number,
) {
  const item = confirmedTools(record).find(
    (row) =>
      row.origin === intent.origin &&
      row.id === intent.itemId &&
      row.version === intent.sourceVersion,
  )
  if (
    intent.policyId !== record.policy.id ||
    !item ||
    !['task', 'reminder'].includes(item.item.kind)
  )
    return undefined
  if (item.completedAt === undefined) {
    const next = { ...record, revision: record.revision + 1 }
    if (item.origin === 'message')
      next.messages = record.messages.map((m) =>
        m.id === item.id ? { ...m, completedAt: now } : m,
      )
    else
      next.candidates = record.candidates!.map((c) =>
        c.id === item.id ? { ...c, completedAt: now } : c,
      )
    return next
  }

  return record
}
