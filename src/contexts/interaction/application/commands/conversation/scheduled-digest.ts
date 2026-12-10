import type {
  Conversation,
  ConversationSummary,
} from '../../../domain/conversation/conversation.ts'
import { digestDay, outstandingTools } from '../../../domain/conversation/confirmed-tools.ts'
import type { SummaryProvider } from '../../ports/out/conversation/summary-provider.ts'
import { summarizeConversation } from './summarize-conversation.ts'

type DigestPeriod = { policyId: string; version: number; slot: number }
type DigestCache = NonNullable<NonNullable<Conversation['digest']>['cached']>
type Permitted = (record: Conversation) => Promise<boolean>

/** 從訂閱游標逐期推進。呼叫者將工作與新游標原子提交，逾窗仍留下該期紀錄。 */
export async function scheduleConversationDigest(
  record: Conversation | undefined,
  cutoff: number,
  now: number,
  permitted: Permitted,
) {
  if (!record?.digest || record.digest.nextAt > cutoff) return
  if (!(await permitted(record))) return { action: 'remove' } as const
  const slot = record.digest.nextAt
  const nextAt = slot + digestDay
  return {
    action: 'schedule',
    period: { policyId: record.policy.id, version: record.digestVersion!, slot },
    expiresAt: record.policy.expiresAt,
    nextAt,
    state: now >= nextAt ? 'expired' : 'pending',
  } as const
}

/** 每次讀取或提交都核對政策、訂閱世代、交付窗口與當前綁定。 */
export async function authorizedDigest(
  record: Conversation | undefined,
  period: DigestPeriod,
  now: number,
  permitted: Permitted,
) {
  if (
    !record?.digest ||
    record.policy.id !== period.policyId ||
    record.digestVersion !== period.version ||
    now < period.slot ||
    now >= period.slot + digestDay ||
    !(await permitted(record))
  )
    return
  return { record, subscription: record.digest }
}

type AuthorizedDigest = NonNullable<Awaited<ReturnType<typeof authorizedDigest>>>

/** 限政策管理者本人收取摘要；只將本期政策與訂閱生效後的訊息送入模型。 */
export async function prepareDigestContent(
  { record, subscription }: AuthorizedDigest,
  slot: number,
  recipientSubject: string | undefined,
  provide: SummaryProvider,
) {
  if (recipientSubject !== record.policy.subject) return
  const from = Math.max(record.policy.startedAt, subscription.since, slot - digestDay)
  const cached = subscription.cached
  const summary =
    cached?.slot === slot && cached.revision === record.revision
      ? cached.summary
      : await summarizeConversation(
          {
            ...record,
            summary: null,
            messages: record.messages.filter((m) => m.at >= from && m.at < slot),
          },
          provide,
          '整理所提供的群組對話，僅描述參與者提出的事項或看法，引用支持每個重點的原文。',
        )
  return { from, summary }
}

/** 再次核對接收者與來源版本；同一期的並行推論採先提交的結果，正式未結事項取自當前快照。 */
export function finishDigestContent(
  current: AuthorizedDigest,
  prepared: AuthorizedDigest,
  recipientSubject: string | undefined,
  slot: number,
  summary: ConversationSummary | null,
  cache: (entry: DigestCache) => void,
) {
  const { record, subscription } = current
  if (
    subscription.recipient !== prepared.subscription.recipient ||
    recipientSubject !== record.policy.subject
  )
    return
  if (record.revision !== prepared.record.revision) throw Error('來源已變更，重新準備摘要')
  const committed = subscription.cached
  const reusable = committed?.slot === slot && committed.revision === record.revision
  const canonical = reusable ? committed.summary : summary
  if (!reusable) cache({ slot, revision: record.revision, summary: canonical })
  const outstanding = outstandingTools(record, slot).map((row) => row.item)
  if (canonical || outstanding.length) return { summary: canonical, outstanding }
}
