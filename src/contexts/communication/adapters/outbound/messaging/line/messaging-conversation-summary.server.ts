import type { InterfaceLocale } from '../../../../../platform/contracts/preference-public.api.ts'
import type { ConversationSummary } from '../../../../contracts/channel-public.api.ts'
import { lineMessage } from './messaging-locale.server.ts'

function summaryMessages(summary: ConversationSummary | null | undefined, locale: InterfaceLocale) {
  return summary?.topics.map(({ title, detail, sources, citations }) => ({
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
      (citations
        ?.map(({ at, quote, kind, version }) =>
          kind === 'confirmed'
            ? (locale === 'en' ? 'Confirmed v' : '已確認版本 ') + version + '「' + quote + '」'
            : new Date(at).toISOString() + '「' + quote.slice(0, 500) + '」',
        )
        .join('\n') ?? sources.join(locale === 'en' ? ', ' : '、')),
  }))
}
/** 每日私訊分開列出附來源的 AI 整理與已確認事項，並保留完整段落。 */
export function conversationDigestPush(
  recipient: string,
  origin: { groupId: string; resourceId: string },
  from: number,
  slot: number,
  summary: ConversationSummary | null,
  outstanding: Array<{ title: string; date?: string | null }>,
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
      lineMessage(locale, 'line_digest_items') +
        (locale === 'en' ? ' (' + outstanding.length + ')' : '（' + outstanding.length + ' 筆）'),
    )
    for (const item of outstanding.slice(0, 5))
      sections.push(item.title + ('date' in item && item.date ? ' · ' + item.date : ''))
  }
  // 依完整段落拆訊息，保留引用；五個有限長度主題及五筆事項可在五則內交付。
  const messages: Array<{ type: 'text'; text: string }> = []
  for (const section of sections) {
    const last = messages.at(-1)
    if (last && last.text.length + section.length < 5000) last.text += '\n' + section
    else messages.push({ type: 'text', text: section })
  }
  return { method: 'pushMessage', request: { to: recipient, messages } } as const
}

type SummaryPush = {
  method: 'pushMessage'
  request: { to: string; messages: Array<{ type: 'text'; text: string }> }
}
interface SummaryQueue {
  pinnedLocale: (key: string) => Promise<InterfaceLocale | undefined>
  pin: (
    key: string,
    delivery: SummaryPush | undefined,
    time: number,
    attempts: undefined,
    locale: InterfaceLocale,
  ) => Promise<'send' | 'accepted' | 'stop'>
  acceptInline: (key: string, delivery: SummaryPush) => Promise<boolean>
}

export function summaryDelivery(
  deliveryRetryKey: (parts: ReadonlyArray<string>) => string,
  lineRetryWindowMs: number,
  acceptedLineRetry: (error: unknown) => boolean,
) {
  function summaryKey(destination: string, eventId: string) {
    return deliveryRetryKey(['conversation-summary', destination, eventId])
  }

  async function conversationAlreadyAccepted(
    outbox: { status: (key: string) => Promise<unknown> },
    destination: string,
    eventId: string,
  ) {
    return (await outbox.status(summaryKey(destination, eventId))) === 'accepted'
  }

  /** 摘要只推送給已通過授權的 LINE 使用者，群組回覆不得附上本文。 */
  async function deliverConversationSummary(
    client: { pushMessage: (request: SummaryPush['request'], key: string) => Promise<unknown> },
    userId: string,
    destination: string,
    eventId: string,
    summary: ConversationSummary | null | undefined,
    outbox: SummaryQueue,
    eventTime: number,
    preferredLocale: InterfaceLocale = 'zh-TW',
    revalidate?: () => Promise<boolean>,
  ) {
    if (!/^U[0-9a-f]{32}$/i.test(userId)) throw new Error('摘要需要私訊接收者')
    const key = summaryKey(destination, eventId)
    // LINE 重送可能晚於 key 的有效期；舊 Webhook 不得重開派送。
    if (eventTime <= Date.now() - lineRetryWindowMs) return false
    const locale = (await outbox.pinnedLocale(key)) ?? preferredLocale
    const messages = summaryMessages(summary, locale)
    const delivery = messages && {
      method: 'pushMessage' as const,
      request: { to: userId, messages },
    }
    const decision = await outbox.pin(key, delivery, Date.now(), undefined, locale)
    if (decision !== 'send' || !delivery) return decision === 'accepted'
    if (summary?.answerRevision !== undefined && !revalidate) return false
    if (revalidate && !(await revalidate())) return false
    // The database round trip can consume the remaining replay window.
    if (eventTime <= Date.now() - lineRetryWindowMs) return false
    try {
      await client.pushMessage(delivery.request, key)
    } catch (error) {
      if (!acceptedLineRetry(error)) throw error
    }
    return outbox.acceptInline(key, delivery)
  }

  return { conversationAlreadyAccepted, deliverConversationSummary }
}
