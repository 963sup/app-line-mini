import { HTTPFetchError, type LineBotClient } from '@line/bot-sdk'
import type { ConversationSummary } from '../../../../../contexts/conversation/contracts/index.ts'
import { deliveryRetryKey, deliveryOutbox } from '../delivery/outbox.server.ts'

/** 摘要只推送給已通過授權的 LINE 使用者，群組回覆不得附上本文。 */
export async function deliverConversationSummary(
  client: Pick<LineBotClient, 'pushMessage'>,
  userId: string,
  destination: string,
  eventId: string,
  summary: ConversationSummary | null | undefined,
  outbox: ReturnType<typeof deliveryOutbox>,
  eventTime: number,
) {
  if (!/^U[0-9a-f]{32}$/i.test(userId)) throw new Error('摘要需要私訊接收者')
  const key = deliveryRetryKey(['conversation-summary', destination, eventId])
  // LINE 重送可能晚於 key 的有效期；舊 Webhook 不得重開派送。
  if (eventTime <= Date.now() - 86_340_000) return false
  const messages = summary?.topics.map(({ title, detail, sources }) => ({
    type: 'text' as const,
    text:
      (summary.range
        ? new Date(summary.range.from).toISOString() +
          ' 至 ' +
          new Date(summary.range.until).toISOString() +
          '（不含）\n'
        : '') +
      'AI 整理｜' +
      title +
      '\n' +
      detail +
      '\n來源：' +
      sources.join('、'),
  }))
  const delivery = messages && { method: 'pushMessage' as const, request: { to: userId, messages } }
  const decision = await outbox.pin(key, delivery, Date.now())
  if (decision !== 'send' || !delivery) return decision === 'accepted'
  try {
    await client.pushMessage(delivery.request, key)
  } catch (error) {
    if (
      !(error instanceof HTTPFetchError) ||
      error.status !== 409 ||
      !error.headers.has('x-line-accepted-request-id')
    )
      throw error
  }
  await outbox.acceptInline(key)
  return true
}

/** 每日私訊分開列出有引用的 AI 整理與 Tools 正式事項；保留完整的 LINE 訊息段落。 */
export function conversationDigestPush(
  recipient: string,
  origin: { groupId: string; resourceId: string },
  from: number,
  slot: number,
  summary: ConversationSummary | null,
  outstanding: { title: string; date?: string | null }[],
) {
  const header =
    '群組摘要 ' + new Date(from).toISOString() + ' 至 ' + new Date(slot).toISOString() + '（不含）'
  const sections = [header, '來源群組 ' + origin.groupId + ' · Repository ' + origin.resourceId]
  for (const t of summary?.topics ?? [])
    sections.push(
      'AI 對話整理（未經人工確認）｜' +
        t.title +
        '：' +
        t.detail +
        '\n來源 ' +
        t.sources.join('、'),
    )
  if (outstanding.length) {
    sections.push('Tools 已確認、尚未結案／當日行程（' + outstanding.length + ' 筆）')
    for (const item of outstanding.slice(0, 5))
      sections.push(item.title + ('date' in item && item.date ? ' · ' + item.date : ''))
    sections.push('完整清單見 MINI App → Tools')
  }
  // 依完整段落拆訊息，保留引用；五個有限長度主題及五筆事項可在五則內交付。
  const messages: { type: 'text'; text: string }[] = []
  for (const section of sections) {
    const last = messages.at(-1)
    if (last && last.text.length + section.length < 5000) last.text += '\n' + section
    else messages.push({ type: 'text', text: section })
  }
  return { method: 'pushMessage', request: { to: recipient, messages } } as const
}
