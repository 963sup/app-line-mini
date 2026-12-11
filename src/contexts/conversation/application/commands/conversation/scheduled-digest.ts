import type { Tool } from '../../../domain/confirmed-item/confirmed-tools.ts'
import type {
  Conversation,
  ConversationSummary,
} from '../../../domain/conversation/conversation.ts'
import { digestDay } from '../../../domain/daily-digest/digest-window.ts'
import type { SummaryProvider } from '../../ports/out/conversation/summary-provider.ts'
import { summarizeConversation } from './summarize-conversation.ts'

type DigestPeriod = { policyId: string; version: number; slot: number }
type DigestCache = NonNullable<NonNullable<Conversation['digest']>['cached']>
type Permitted = (record: Conversation) => Promise<boolean>

/** Commit the job and cursor advance atomically, including expired slots, so retries account for every period. */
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

/** Recheck the live binding, policy and subscription version on reads and commits within the delivery window. */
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

/** Only the policy owner may receive the digest. Model input starts at the latest of policy start, subscription start and period start. */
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

/** Recheck the recipient before delivery. A changed revision requires new preparation; concurrent summaries for the same slot and revision use the first committed result. Outstanding items come from the current snapshot. */
export function finishDigestContent(
  current: AuthorizedDigest,
  prepared: AuthorizedDigest,
  recipientSubject: string | undefined,
  slot: number,
  summary: ConversationSummary | null,
  cache: (entry: DigestCache) => void,
  outstanding: Tool['item'][],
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
  if (canonical || outstanding.length) return { summary: canonical, outstanding }
}

/**
 * Commit one due period. The cursor and its outbox entry share the supplied
 * transaction; expired periods are still accounted for.
 */
export async function commitDigestPeriod(
  record: Conversation | undefined,
  cutoff: number,
  now: number,
  ports: {
    permitted: Permitted
    remove(): void
    enqueue(period: DigestPeriod, expiresAt: number, state: 'pending' | 'expired'): void
    advance(nextAt: number): void
  },
) {
  const decision = await scheduleConversationDigest(record, cutoff, now, ports.permitted)
  if (!decision) return false
  if (decision.action === 'remove') {
    ports.remove()
    return false
  }
  ports.enqueue(decision.period, decision.expiresAt, decision.state)
  ports.advance(decision.nextAt)
  return decision.state === 'pending'
}

/** Each period is independently committed; the persistent cursor carries remaining work. */
export async function enqueueDueDigests<Location>(
  cutoff: number,
  due: (cutoff: number, limit: number) => Promise<Location[]>,
  commit: (location: Location, cutoff: number) => Promise<boolean>,
) {
  let queued = 0
  for (let page = 0; page < 3; page++) {
    const locations = await due(cutoff, 20)
    if (!locations.length) break
    for (const location of locations) if (await commit(location, cutoff)) queued++
  }
  return queued
}

/** Provider calls occur between two authorized snapshots, never inside a retriable transaction. */
export async function resolveDigestContent<Result>(
  slot: number,
  ports: {
    prepare(): Promise<AuthorizedDigest | undefined>
    subjectFor(recipient: string): Promise<string | undefined>
    provide: SummaryProvider
    commit(
      prepared: AuthorizedDigest,
      recipientSubject: string | undefined,
      content: NonNullable<Awaited<ReturnType<typeof prepareDigestContent>>>,
    ): Promise<Result | undefined>
  },
) {
  const prepared = await ports.prepare()
  if (!prepared) return
  const recipient = prepared.subscription.recipient
  const content = await prepareDigestContent(
    prepared,
    slot,
    await ports.subjectFor(recipient),
    ports.provide,
  )
  if (!content) return
  return ports.commit(prepared, await ports.subjectFor(recipient), content)
}
