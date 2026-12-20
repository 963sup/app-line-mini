import {
  collectConversationEvent,
  conversationMessageLimit,
} from './channel-conversation.aggregate.ts'
import type {
  Conversation,
  ConversationEvent,
  ConversationMessage,
} from './channel-conversation.aggregate.ts'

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
  let sequence = record.evidenceSequence
  const prior = new Map(known.map((row) => [row.id, row]))
  const writes = new Map<string, ConversationEvidence>()
  for (const event of events) {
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
    const changed = collectConversationEvent(window, event, now)
    if (changed === window) continue
    const current = changed.messages.find((m) => m.id === event.id)
    if (current) {
      writes.set(
        event.id,
        source(current, previous?.position ?? ++sequence, (previous?.version ?? 0) + 1),
      )
    } else {
      writes.set(event.id, { id: event.id, removed: true })
    }
    next = historyOnly ? { ...next, revision: changed.revision } : changed
  }
  if (writes.size) next = { ...next, evidenceSequence: sequence }
  return { next, writes: [...writes.values()] }
}
