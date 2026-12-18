import { collectConversationEvent, conversationMessageLimit } from './conversation.ts'
import type { Conversation, ConversationEvent, ConversationMessage } from './conversation.ts'

export type ConversationEvidence =
  | { id: string; removed: true }
  | {
      id: string
      position: number
      version: number
      at: number
      text: string
      attachment?: ConversationMessage['attachment']
      content?: { version: number; text: string }
    }

function source(
  message: ConversationMessage,
  position: number,
  version: number,
): ConversationEvidence {
  const { id, text, at, attachment } = message
  return { id, text, at, position, version, ...(attachment && { attachment }) }
}

/** Never evict reviewed work, pending jobs or evidence referenced by candidates. */
function disposable(record: Conversation) {
  const pinned = new Set([
    ...(record.extractionPending ?? []),
    ...(record.candidates ?? []).flatMap((c) => c.sources),
  ])
  return record.messages.find(
    (m) =>
      !m.review &&
      !pinned.has(m.id) &&
      m.parsed?.state !== 'pending' &&
      m.parsed?.state !== 'blocked',
  )
}

/** Apply in arrival order. An edit keeps its original page position. Only the final value per ID is written. */
export function collectEvidence(
  record: Conversation,
  events: Array<ConversationEvent>,
  known: Array<ConversationEvidence>,
  now: number,
) {
  let next = record
  let sequence = record.evidenceSequence ?? 0
  const prior = new Map(known.map((row) => [row.id, row]))
  const writes = new Map<string, ConversationEvidence>()
  // Seed the old bounded snapshot once, before any source can leave the window.
  if (record.evidenceSequence === undefined) {
    for (const m of record.messages) writes.set(m.id, source(m, ++sequence, 1))
  }
  for (const event of events) {
    if (record.removed.includes(event.id)) continue
    const previous = writes.get(event.id) ?? prior.get(event.id)
    if (previous && ('removed' in previous || event.kind === 'message')) continue
    const outside = previous && !next.messages.some((m) => m.id === event.id)
    let window = next
    let historyOnly = false
    if (outside && event.kind === 'edit') {
      window = { ...next, messages: [previous] }
      historyOnly = true
    } else if (event.kind === 'message' && next.messages.length >= conversationMessageLimit) {
      const evict = disposable(next)
      historyOnly = !evict
      window = {
        ...next,
        messages: evict ? next.messages.filter((m) => m !== evict) : [],
        summary: null,
      }
    }
    const input = window.removed.length ? { ...window, removed: [] } : window
    const changed = collectConversationEvent(input, event, now)
    if (changed === input) continue
    const current = changed.messages.find((m) => m.id === event.id)
    if (current) {
      writes.set(
        event.id,
        source(current, previous?.position ?? ++sequence, (previous?.version ?? 0) + 1),
      )
    } else {
      writes.set(event.id, { id: event.id, removed: true })
    }
    // Durable tombstones replace new snapshot markers. Keep existing legacy markers.
    next = historyOnly
      ? { ...next, revision: changed.revision }
      : { ...changed, removed: next.removed }
  }
  if (writes.size) next = { ...next, evidenceSequence: sequence }
  return { next, writes: [...writes.values()] }
}
