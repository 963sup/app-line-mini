import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { digestDay, dueDigestItems } from '../contracts/notification-public.api.ts'
import type { Tool } from '../domain/channel-confirmed-item-confirmed-tools.service.ts'
import type { Conversation, ConversationSummary } from '../domain/channel-conversation.aggregate.ts'
import type { SummaryProvider } from '../ports/outbound/channel-summary-provider.out-port.ts'
import { summarizeConversation } from './channel-summarize-conversation.command.ts'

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
  rows: ReadonlyArray<Tool>,
) {
  const { record, subscription } = current
  if (
    subscription.recipient !== prepared.subscription.recipient ||
    recipientSubject !== record.policy.subject
  )
    return
  if (record.revision !== prepared.record.revision) throw Error('來源已變更，重新準備摘要')
  const outstanding = dueDigestItems(rows, slot, record.policy.candidateTimeZone ?? 'UTC').map(
    (row) => row.item,
  )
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
    remove: () => void
    enqueue: (
      period: DigestPeriod,
      expiresAt: number,
      state: 'pending' | 'expired',
      subject: string,
    ) => void | Promise<void>
    advance: (nextAt: number) => void
  },
) {
  const decision = await scheduleConversationDigest(record, cutoff, now, ports.permitted)
  if (!decision || !record) return false
  if (decision.action === 'remove') {
    ports.remove()
    return false
  }
  await ports.enqueue(decision.period, decision.expiresAt, decision.state, record.policy.subject)
  ports.advance(decision.nextAt)
  return decision.state === 'pending'
}

/** Provider calls occur between two authorized snapshots, never inside a retriable transaction. */
export async function resolveDigestContent<TResult>(
  slot: number,
  ports: {
    prepare: () => Promise<AuthorizedDigest | undefined>
    subjectFor: (recipient: string) => Promise<string | undefined>
    provide: SummaryProvider
    commit: (
      prepared: AuthorizedDigest,
      recipientSubject: string | undefined,
      content: NonNullable<Awaited<ReturnType<typeof prepareDigestContent>>>,
    ) => Promise<TResult | undefined>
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

type DigestGroup = { destination: string; groupId: string }
type DigestRead = {
  read: () => Promise<Conversation | undefined>
}
type DigestPermission = (
  scope: TransactionScope,
  groupId: string,
  record: Conversation,
  now: number,
) => Promise<boolean>

/** Each period is independently committed; the persistent cursor carries remaining work. */
async function enqueueDueDigests<TLocation>(
  cutoff: number,
  due: (cutoff: number, limit: number) => Promise<Array<TLocation>>,
  commit: (location: TLocation, cutoff: number) => Promise<boolean>,
) {
  let queued = 0
  for (let page = 0; page < 3; page++) {
    const locations = await due(cutoff, 20)
    if (!locations.length) break
    for (const location of locations) if (await commit(location, cutoff)) queued++
  }
  return queued
}

/** A page is only a discovery hint. Resolve and authorize each due period inside its own fresh attempt. */
export function scheduleDueConversations(ports: {
  clock: () => number
  due: (cutoff: number, limit: number) => Promise<Array<DigestGroup>>
  unit: UnitOfWork
  store: (
    scope: TransactionScope,
    location: DigestGroup,
  ) => DigestRead & { remove: () => void; advanceDigest: (nextAt: number) => void }
  permitted: DigestPermission
  enqueue: (
    scope: TransactionScope,
    job: DigestGroup & DigestPeriod,
    subject: string,
    expiresAt: number,
    now: number,
    state: 'pending' | 'expired',
  ) => Promise<void>
}) {
  return enqueueDueDigests(ports.clock(), ports.due, (location, cutoff) =>
    ports.unit.run(async (scope) => {
      const store = ports.store(scope, location)
      const record = await store.read()
      const now = ports.clock()
      return commitDigestPeriod(record, cutoff, now, {
        permitted: (current) => ports.permitted(scope, location.groupId, current, now),
        remove: store.remove,
        enqueue: (period, expiresAt, state, subject) =>
          ports.enqueue(scope, { ...location, ...period }, subject, expiresAt, now, state),
        advance: store.advanceDigest,
      })
    }),
  )
}

/** Prepare under a read snapshot. The second snapshot gates tool disclosure and cache writes after inference. */
export function publishDigestContent<TResult>(
  job: DigestPeriod & DigestGroup,
  ports: {
    clock: () => number
    snapshot: UnitOfWork['run']
    unit: UnitOfWork
    store: (scope: TransactionScope) => DigestRead & { cacheDigest: (entry: DigestCache) => void }
    permitted: DigestPermission
    subjectFor: (recipient: string) => Promise<string | undefined>
    provide: SummaryProvider
    tools: (
      scope: TransactionScope,
      subject: string,
      record: Conversation,
    ) => Promise<ReadonlyArray<Tool>>
    render: (
      recipient: string,
      resourceId: string,
      from: number,
      result: NonNullable<ReturnType<typeof finishDigestContent>>,
    ) => TResult
  },
) {
  const read = async (scope: TransactionScope, store = ports.store(scope)) => {
    const record = await store.read()
    const now = ports.clock()
    return authorizedDigest(record, job, now, (current) =>
      ports.permitted(scope, job.groupId, current, now),
    )
  }
  return resolveDigestContent(job.slot, {
    prepare: () => ports.snapshot(read),
    subjectFor: ports.subjectFor,
    provide: ports.provide,
    commit: (prepared, recipientSubject, content) =>
      ports.unit.run(async (scope) => {
        const store = ports.store(scope)
        const current = await read(scope, store)
        if (!current) return
        const { record } = current
        const rows = await ports.tools(scope, record.policy.subject, record)
        const result = finishDigestContent(
          current,
          prepared,
          recipientSubject,
          job.slot,
          content.summary,
          store.cacheDigest,
          rows,
        )
        if (result)
          return ports.render(
            prepared.subscription.recipient,
            record.policy.resource.id,
            content.from,
            result,
          )
      }),
  })
}
