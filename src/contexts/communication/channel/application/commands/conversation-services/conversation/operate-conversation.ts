import { questionBudget } from './question-budget.ts'
import { citeAlias } from '../../../../domain/conversation/group-knowledge.ts'
import type {
  EmbeddingProvider,
  SemanticEvidenceReader,
} from '../../../ports/out/conversation-services/conversation/semantic.ts'
import { searchableSource } from '../../../../domain/conversation/media-evidence.ts'
import { fuse } from '../../../queries/conversation-services/conversation/search-evidence.ts'
import { privateSearch } from '../../../queries/conversation-services/conversation/private-search.ts'
import { confirmedAnswer } from '../../../../domain/conversation/confirmed-answer.ts'
import { confirmAnswer } from '../../../queries/conversation-services/conversation/answer-conversation.ts'
import { matchesRequiredSubject } from '../../../../../../../core/authorization/expected-subject.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../../../core/transaction/unit-of-work.ts'
import type { Conversation } from '../../../../domain/conversation/conversation.ts'
import type { ConversationInput } from '../../../ports/in/conversation-services/conversation/conversation-operation.ts'
import type { SummaryProvider } from '../../../ports/out/conversation-services/conversation/summary-provider.ts'
import type { operateConfirmedTool } from './operate-confirmed-tool.ts'
import { prepareConversationOperation } from './prepare-conversation-operation.ts'
import { commitConversationSummary, summarizeConversation } from './summarize-conversation.ts'

type Preparation = Parameters<typeof prepareConversationOperation>[3]
type ConversationPorts = {
  semantic?: EmbeddingProvider & SemanticEvidenceReader
  group?: (
    scope: TransactionScope,
    groupId: string,
  ) => {
    read: () => Promise<Conversation | undefined>
    evidence: Preparation['evidence']
    permitted: (record: Conversation) => Promise<boolean>
  }
  account?: (record: Conversation, characters: number, charge: boolean) => Promise<boolean>
  snapshot: UnitOfWork['run']
  unit: UnitOfWork
  store: (scope: TransactionScope) => Pick<Preparation, 'save' | 'revoke' | 'evidence'> & {
    read: () => Promise<Conversation | undefined>
  }
  recipientSubject: (recipient: string) => Promise<string | undefined>
  managedResource: (scope: TransactionScope) => Promise<{ status: string }>
  activeBinding: (scope: TransactionScope) => ReturnType<Preparation['activeBinding']>
  permitted: (scope: TransactionScope, record: Conversation) => Promise<boolean>
  tools: (
    scope: TransactionScope,
    record: Conversation,
  ) => Promise<ReturnType<typeof operateConfirmedTool>>
  now: () => number
  newId: () => string
  retry: (policyId: string) => Promise<unknown>
  recompute: (policyId: string) => Promise<unknown>
  provide: (
    payload: Parameters<SummaryProvider>[0],
    prepared: Conversation,
  ) => ReturnType<SummaryProvider>
}

/** Choose the minimum consistency boundary per command. Identity lookup and model calls run outside retriable transactions. */
export async function operateConversation(
  subject: string,
  input: ConversationInput,
  ports: ConversationPorts,
) {
  const { action } = input
  const semantic = ports.semantic
  if (action === 'conversation-reindex' && input.vectors) {
    if (!semantic) return { status: 'invalid' } as const
    const authorized = async (scope: TransactionScope) => {
      const store = ports.store(scope)
      const record = await store.read()
      if (
        !record?.policy.semantic ||
        record.policy.resource.id !== input.resource.id ||
        record.policy.id !== input.policyId ||
        record.policy.subject !== subject ||
        !(await ports.permitted(scope, record))
      )
        return
      return { record, evidence: store.evidence }
    }
    const batch = await ports.snapshot(async (scope) => {
      const state = await authorized(scope)
      if (!state?.evidence.vectorPage) return
      const page = await state.evidence.vectorPage(input.policyId, input.before)
      return {
        prepared: state.record,
        before: page.before,
        rows: page.rows.flatMap((row) => searchableSource(row, state.record.policy) ?? []),
      }
    })
    if (!batch) return { status: 'forbidden' } as const
    const vectors = await semantic.embed(
      batch.rows.map((row) => row.text),
      batch.prepared,
    )
    return ports.unit.run(async (scope) => {
      const state = await authorized(scope)
      if (!state?.evidence.vectorPut) return { status: 'forbidden' } as const
      const rows = await state.evidence.load(
        input.policyId,
        batch.rows.map((row) => row.id),
      )
      let updated = 0
      for (const [i, source] of batch.rows.entries()) {
        const row = rows.find((r) => r.id === source.id)
        const live = row && searchableSource(row, state.record.policy)
        if (live && source.version === live.version && source.text === live.text) {
          state.evidence.vectorPut(input.policyId, source.id, source.version, vectors[i])
          updated++
        }
      }
      return { status: 'ok', updated, before: batch.before } as const
    })
  }
  if (input.action === 'conversation-private-search')
    return ports.snapshot((scope) =>
      privateSearch(subject, input, async (groupId) => {
        const group = ports.group?.(scope, groupId)
        if (!group) return
        const record = await group.read()
        if (record)
          return { record, evidence: group.evidence, permitted: await group.permitted(record) }
      }),
    )
  const recipientSubject =
    action === 'conversation-set-digest' && input.recipient
      ? await ports.recipientSubject(input.recipient)
      : undefined
  const prepare = async (scope: TransactionScope) => {
    const store = ports.store(scope)
    return prepareConversationOperation(subject, input, await store.read(), {
      recipientSubject,
      mayManage: async () => (await ports.managedResource(scope)).status === 'ok',
      activeBinding: () => ports.activeBinding(scope),
      permitted: (current) => ports.permitted(scope, current),
      transfer: async (current, item, command) => {
        const operate = await ports.tools(scope, current)
        const { status } = await operate(item, command)
        return { status: status === 'inactive' ? 'conflict' : status }
      },
      save: store.save,
      revoke: store.revoke,
      evidence: store.evidence,
      now: ports.now,
      newId: ports.newId,
    })
  }
  const readOnly =
    action === 'conversation-query' ||
    action === 'conversation-digest-settings' ||
    action === 'conversation-ask' ||
    action === 'conversation-summary'
  const prepared = await (readOnly ? ports.snapshot(prepare) : ports.unit.run(prepare))
  // Provider calls must follow preparation, outside any retriable transaction.
  if (prepared.status === 'retry' || prepared.status === 'recompute') {
    const policyId = prepared.record.policy.id
    if (prepared.status === 'retry') await ports.retry(policyId)
    else await ports.recompute(policyId)
    return { status: 'ok' } as const
  }
  if (prepared.status !== 'ready') return prepared
  const { record, answer } = prepared
  let context = answer?.record ?? record
  const question = action === 'conversation-ask'
  const reviewed = answer ? confirmedAnswer(record, answer.expanded) : undefined
  const charge = questionBudget(
    (size) => ports.account?.(record, size, true) ?? Promise.resolve(true),
  )
  const semanticQuestion = record.policy.semantic && semantic ? answer?.expanded : undefined
  if (answer && semanticQuestion && !reviewed && semantic) {
    await charge(semanticQuestion.length)
    try {
      const [vector] = await semantic.embed([semanticQuestion], record)
      const ids = await semantic.nearest(record.policy.id, vector)
      const extra = await ports.snapshot(async (scope) => {
        const store = ports.store(scope)
        const live = await store.read()
        if (
          !live ||
          live.policy.id !== record.policy.id ||
          live.revision !== record.revision ||
          !(await ports.permitted(scope, live))
        )
          return []
        const rows = await store.evidence.load(
          record.policy.id,
          ids.map((x) => x.id),
        )
        return ids.flatMap((hit) => {
          const row = rows.find((r) => r.id === hit.id)
          return row && 'position' in row && row.version === hit.version
            ? (searchableSource(row, live.policy) ?? [])
            : []
        })
      })
      const base = answer.record.messages
      const order = fuse(
        base.map((m) => m.id),
        extra.map((m) => m.id),
      )
      const messages = order.flatMap(
        (id) => extra.find((m) => m.id === id) ?? base.find((m) => m.id === id) ?? [],
      )
      for (const row of extra) answer.versions.set(row.id, row.version)
      context = { ...context, messages }
    } catch {
      /* A missing index or provider outage leaves authorized lexical results intact. */
    }
  }
  const summary =
    reviewed ??
    (await summarizeConversation(
      context,
      async (payload) => {
        if (!question) return ports.provide(payload, record)
        const size = JSON.stringify(payload).length
        await charge(size)
        if (semanticQuestion) {
          const valid = ports.account
            ? await ports.account(record, size, false)
            : await ports.snapshot(async (scope) => {
                const live = await ports.store(scope).read()
                return (
                  !!live &&
                  live.policy.id === record.policy.id &&
                  live.revision === record.revision &&
                  live.policy.subject === subject &&
                  (await ports.permitted(scope, live))
                )
              })
          if (!valid) throw Error('問答授權已失效')
        }
        return ports.provide(payload, record)
      },
      answer?.expanded,
      subject,
    ))
  const commit = async (scope: TransactionScope) => {
    const store = ports.store(scope)
    const current = await store.read()
    const result = await commitConversationSummary(record, current, summary, question, {
      permitted: (candidate) => ports.permitted(scope, candidate),
      actorHasBinding: async () => !!(await ports.activeBinding(scope)),
      save: store.save,
    })
    if (!answer || !current || result.status !== 'ok') return result
    return {
      ...result,
      truncated: answer.truncated,
      summary: citeAlias(
        current,
        question ? input.question : '',
        reviewed ??
          (summary ? await confirmAnswer(current, store.evidence, summary, answer.versions) : null),
      ),
    }
  }
  return question ? ports.snapshot(commit) : ports.unit.run(commit)
}

type Operation = (input: ConversationInput) => ReturnType<typeof operateConversation>

/** Answers stay private. Persisted summaries are disclosed only after a fresh authorization read. */
export async function readConversationResponse(
  destination: string,
  groupId: string,
  question: string | undefined,
  source: Pick<ConversationPorts, 'snapshot'> & {
    store: (scope: TransactionScope) => Pick<ReturnType<ConversationPorts['store']>, 'read'>
  },
  operate: Operation,
) {
  const resource = await source.snapshot(
    async (scope) => (await source.store(scope).read())?.policy.resource,
  )
  if (resource?.kind !== 'Repository') return
  const target = {
    resource: { kind: resource.kind, id: resource.id },
    destination,
    groupId,
  } as const
  const result = await operate(
    question
      ? { ...target, action: 'conversation-ask', question }
      : { ...target, action: 'conversation-summary' },
  )
  if (result.status !== 'ok') return
  if (question && 'summary' in result) return result.summary
  const checked = await operate({ ...target, action: 'conversation-query' })
  if (checked.status === 'ok' && 'summary' in checked) return checked.summary
}

/** Subscription commands and direct conversation intents use the same generation checks. */
export async function manageDigestSubscription(
  subject: string,
  input: { subject: string } & Pick<ConversationInput, 'destination' | 'groupId' | 'resource'> &
    (
      | { action: 'read' }
      | ({ policyId: string; version: number } & (
          | { action: 'subscribe'; recipient: string; notice: string }
          | { action: 'cancel' }
        ))
    ),
  operate: Operation,
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  const { destination, groupId, resource } = input
  const scope = { destination, groupId, resource }
  if (input.action === 'read') return operate({ ...scope, action: 'conversation-digest-settings' })
  const result = await operate({
    ...scope,
    action: 'conversation-set-digest',
    policyId: input.policyId,
    version: input.version,
    recipient: input.action === 'subscribe' ? input.recipient : null,
    notice: input.action === 'subscribe' ? input.notice : undefined,
  })
  if (result.status !== 'ok') return { status: result.status } as const
  return {
    status: 'ok',
    state: input.action === 'subscribe' ? 'subscribed' : 'cancelled',
    policyId: input.policyId,
  } as const
}
