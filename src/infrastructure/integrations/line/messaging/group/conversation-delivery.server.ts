import type { InterfaceLocale } from '../../../../../contexts/account/contracts/index.ts'
import { lineMessage } from '../messages/locale.ts'
import type { RuntimeMessagingClient } from '../runtime-client.server.ts'
import { acceptedLineRetry, lineRetryWindowMs } from '../delivery/retry-protocol.server.ts'
import type { ConversationSummary } from '../../../../../contexts/conversation/contracts/index.ts'
import { deliveryRetryKey, deliveryOutbox } from '../delivery/outbox.server.ts'

/** 摘要只推送給已通過授權的 LINE 使用者，群組回覆不得附上本文。 */
export async function deliverConversationSummary(
  client: Pick<RuntimeMessagingClient, 'pushMessage'>,
  userId: string,
  destination: string,
  eventId: string,
  summary: ConversationSummary | null | undefined,
  outbox: ReturnType<typeof deliveryOutbox>,
  eventTime: number,
  preferredLocale: InterfaceLocale = 'zh-TW',
) {
  if (!/^U[0-9a-f]{32}$/i.test(userId)) throw new Error('摘要需要私訊接收者')
  const key = deliveryRetryKey(['conversation-summary', destination, eventId])
  // LINE 重送可能晚於 key 的有效期；舊 Webhook 不得重開派送。
  if (eventTime <= Date.now() - lineRetryWindowMs) return false
  const locale = (await outbox.pinnedLocale(key)) ?? preferredLocale
  const messages = summary?.topics.map(({ title, detail, sources }) => ({
    type: 'text' as const,
    text:
      (summary.range
        ? new Date(summary.range.from).toISOString() +
          lineMessage(locale, 'line_range_until') +
          new Date(summary.range.until).toISOString() +
          lineMessage(locale, 'line_range_exclusive') +
          '\n'
        : '') +
      lineMessage(locale, 'line_summary_header') +
      title +
      '\n' +
      detail +
      '\n' +
      lineMessage(locale, 'line_summary_source') +
      sources.join(locale === 'en' ? ', ' : '、'),
  }))
  const delivery = messages && { method: 'pushMessage' as const, request: { to: userId, messages } }
  const decision = await outbox.pin(key, delivery, Date.now(), undefined, locale)
  if (decision !== 'send' || !delivery) return decision === 'accepted'
  try {
    await client.pushMessage(delivery.request, key)
  } catch (error) {
    if (!acceptedLineRetry(error)) throw error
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
  locale: InterfaceLocale = 'zh-TW',
) {
  const header =
    lineMessage(locale, 'line_digest_header') +
    new Date(from).toISOString() +
    lineMessage(locale, 'line_range_until') +
    new Date(slot).toISOString() +
    lineMessage(locale, 'line_range_exclusive')
  const sections = [
    header,
    lineMessage(locale, 'line_digest_group') +
      origin.groupId +
      ' · Repository ' +
      origin.resourceId,
  ]
  for (const t of summary?.topics ?? [])
    sections.push(
      lineMessage(locale, 'line_digest_ai') +
        t.title +
        (locale === 'en' ? ': ' : '：') +
        t.detail +
        '\n' +
        lineMessage(locale, 'line_digest_source') +
        t.sources.join(locale === 'en' ? ', ' : '、'),
    )
  if (outstanding.length) {
    sections.push(
      lineMessage(locale, 'line_digest_tools') +
        (locale === 'en' ? ' (' + outstanding.length + ')' : '（' + outstanding.length + ' 筆）'),
    )
    for (const item of outstanding.slice(0, 5))
      sections.push(item.title + ('date' in item && item.date ? ' · ' + item.date : ''))
    sections.push(lineMessage(locale, 'line_digest_full_list'))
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
