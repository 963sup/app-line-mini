import type { Conversation } from './conversation.ts'
import { conversationItem, type ConversationItem } from './conversation-item.ts'
import type { CandidateFields } from './candidate.ts'

type Tool = {
  id: string
  origin: 'message' | 'candidate'
  version: number
  at: number
  sources: string[]
  item: ConversationItem | CandidateFields
  completedAt?: number
}

/** Tools 與提醒共用相同的已確認資源。引用仍在重算的候選暫停顯示。 */
export function confirmedTools(record: Conversation): Tool[] {
  const rows: Tool[] = []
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
  // 只有仍存在、已就緒且沒有等待重算的引用，才能支持該筆正式事項。
  const pending = new Set(record.extractionPending)
  const times = new Map(
    record.messages
      .filter((m) => !pending.has(m.id) && (!m.parsed || m.parsed.state === 'ready'))
      .map((m) => [m.id, m.at]),
  )
  for (const c of record.candidates ?? []) {
    if (c.status !== 'confirmed' || !c.sources.length || !c.sources.every((id) => times.has(id)))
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

/** 每日 UTC 03:00 切分交付窗口；訂閱不追溯至加入前。 */
export const digestDay = 86_400_000
export function nextDigestSlot(now: number) {
  const boundary = Math.floor((now - 3 * 3_600_000) / digestDay) * digestDay + 3 * 3_600_000
  return boundary + digestDay
}

/** 待辦可不指定日期，行程只提醒當天，具期限提醒與待辦涵蓋逾期未結項。 */
export function outstandingTools(record: Conversation, slot: number) {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: record.policy.candidateTimeZone ?? 'UTC',
  }).format(slot)
  return confirmedTools(record).filter(({ item, completedAt }) => {
    if (completedAt !== undefined) return false
    const date = 'date' in item ? item.date : null
    if (item.kind === 'event') return date === day
    if (item.kind === 'reminder' || item.kind === 'task') return !date || date <= day
    return false
  })
}

/** 只有當代已確認的待辦或提醒可結案；重複提交保留第一次完成時間。 */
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
