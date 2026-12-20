import { proposal } from './channel-conversation-group-knowledge.service.ts'
import type { Conversation } from './channel-conversation.aggregate.ts'
import { conversationItem } from './channel-conversation-item.entity.ts'
import type { ConversationItem } from './channel-conversation-item.entity.ts'
import type { CandidateFields } from './channel-conversation-candidate.entity.ts'

import { hasReviewEvidence } from './channel-conversation-review-candidates.policy.ts'

export type Tool = {
  id: string
  origin: 'message' | 'candidate'
  version: number
  at: number
  sources: Array<string>
  item: ConversationItem | CandidateFields
  completedAt?: number
  expense?: {
    id: string
    ownerId: string
    state: 'awaiting-evidence' | 'pending' | 'approved' | 'rejected'
  }
}

export type ConfirmedToolSource = Pick<Tool, 'origin' | 'id' | 'version'> & { policyId: string }

export type ConfirmedToolLocation = {
  id: string
  ownerId: string
  repositoryId: string
  ownerGeneration: number
  source: ConfirmedToolSource
}

/** Projects confirmed items whose supporting sources are still current. */
export function confirmedTools(record: Conversation): Array<Tool> {
  const rows: Array<Tool> = []
  for (const m of record.messages) {
    if (m.review !== 'confirmed') continue
    const item = m.attachment
      ? { kind: 'attachment' as const, format: m.attachment, title: m.text }
      : conversationItem(m.text)
    if (item)
      rows.push({
        id: m.id,
        origin: 'message',
        version: m.at,
        at: m.at,
        sources: [m.id],
        item,
        completedAt: m.completedAt,
      })
  }
  const pending = new Set(record.extractionPending)
  const times = new Map(
    record.messages
      .filter((m) => !pending.has(m.id) && (!m.parsed || m.parsed.state === 'ready'))
      .map((m) => [m.id, m.at]),
  )
  for (const c of record.candidates ?? []) {
    if (
      proposal(c) ||
      c.status !== 'confirmed' ||
      !hasReviewEvidence(record, c) ||
      !c.sources.every((id) => times.has(id))
    )
      continue
    const { kind, title, date, assignee } = c
    rows.push({
      id: c.id,
      origin: 'candidate',
      version: c.revision,
      at: Math.max(...c.sources.map((id) => times.get(id)!)),
      sources: c.sources,
      completedAt: c.completedAt,
      item: { kind, title, date, assignee },
    })
  }
  return rows
}
