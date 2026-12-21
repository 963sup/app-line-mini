import { authorizedConversation } from './channel-permits-conversation-policy.query.ts'
import type { Conversation, ConversationSummary } from '../domain/channel-conversation.aggregate.ts'
import type { SummaryProvider } from '../ports/outbound/channel-summary-provider.out-port.ts'

/** 已覆蓋的訊息只以既有摘要提供；編輯或刪除會使摘要失效並重新計算。 */
export async function summarizeConversation(
  state: Conversation,
  provide: SummaryProvider,
  question?: string,
  subject?: string,
) {
  const previous = question ? null : state.summary
  const covered = new Set(previous?.covered)
  // 同一份有效證據限定模型輸入與回傳引用。未擴充用途的政策及共用摘要都只讀文字。
  const mediaAllowed =
    question &&
    state.policy.processAttachmentContent &&
    state.policy.includeMediaInAnswers &&
    state.policy.subject === subject
  const evidence = state.messages.flatMap(({ id, at, attachment, parsed, text }) => {
    if (!attachment) return [{ id, at, text }]
    return mediaAllowed && parsed?.state === 'ready' ? [{ id, at, text: parsed.text }] : []
  })
  const messages = evidence.filter(({ id }) => !covered.has(id))
  if (!messages.length) return previous
  const topics = await provide({
    previous: previous?.topics ?? [],
    messages,
    ...(question && { question }),
  })
  if (question && !topics.length) return null
  const ids = new Set(evidence.map(({ id }) => id))
  if (
    topics.length === 0 ||
    topics.length > 5 ||
    topics.some(
      ({ title, detail, sources }) =>
        !title.trim() ||
        title.length > 80 ||
        !detail.trim() ||
        detail.length > 400 ||
        !sources.length ||
        sources.length > 5 ||
        sources.some((id) => !ids.has(id)),
    )
  )
    throw new Error('摘要輸出或來源引用不符合契約')
  return {
    topics,
    covered: [...ids],
    range: {
      from: Math.min(...evidence.map((m) => m.at)),
      until: Math.max(...evidence.map((m) => m.at)) + 1,
    },
  }
}

/** 模型返回後，在提交交易內重驗兩方資格及來源世代。問答僅回傳結果，增量摘要只提交新版本。 */
export async function commitConversationSummary(
  prepared: Conversation,
  current: Conversation | undefined,
  summary: ConversationSummary | null,
  isQuestion: boolean,
  ports: {
    permitted: (record: Conversation) => Promise<boolean>
    actorHasBinding: () => Promise<boolean>
    save: (record: Conversation) => void
  },
) {
  const record = await authorizedConversation(
    current,
    { policyId: prepared.policy.id, revision: prepared.revision },
    ports.permitted,
  )
  if (!record || !(await ports.actorHasBinding())) return { status: 'conflict' } as const
  if (!isQuestion && summary && summary !== prepared.summary)
    ports.save({ ...record, summary, revision: record.revision + 1 })
  return {
    status: 'ok',
    summary,
    policyId: record.policy.id,
    collected: record.messages.length,
    covered: summary?.covered.length ?? 0,
  } as const
}
