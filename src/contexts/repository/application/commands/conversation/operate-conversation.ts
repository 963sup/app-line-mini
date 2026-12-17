import { matchesRequiredSubject } from '../../../../../core/authorization/expected-subject.ts'
import type { TransactionScope } from '../../../../../core/transaction/scope.ts'
import type { UnitOfWork } from '../../../../../core/transaction/unit-of-work.ts'
import type { Conversation } from '../../../domain/conversation/conversation.ts'
import type { ConversationInput } from '../../ports/in/conversation/conversation-operation.ts'
import type { SummaryProvider } from '../../ports/out/conversation/summary-provider.ts'
import type { operateConfirmedTool } from './operate-confirmed-tool.ts'
import {
  continueConversationOperation,
  prepareConversationOperation,
} from './prepare-conversation-operation.ts'
import { commitConversationSummary, summarizeConversation } from './summarize-conversation.ts'

type Preparation = Parameters<typeof prepareConversationOperation>[3]
type ConversationPorts = {
  snapshot: UnitOfWork['run']
  unit: UnitOfWork
  store: (
    scope: TransactionScope,
  ) => Pick<Preparation, 'save' | 'revoke'> & { read: () => Promise<Conversation | undefined> }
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
  provide: SummaryProvider
}

/** Choose the minimum consistency boundary per command. Identity lookup and model calls run outside retriable transactions. */
export async function operateConversation(
  subject: string,
  input: ConversationInput,
  ports: ConversationPorts,
) {
  const { action } = input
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
  return continueConversationOperation(prepared, {
    retry: (record) => ports.retry(record.policy.id),
    recompute: (record) => ports.recompute(record.policy.id),
    summarize: async (record) => {
      const question = action === 'conversation-ask'
      const summary = await summarizeConversation(
        record,
        ports.provide,
        question ? input.question : undefined,
        subject,
      )
      const commit = async (scope: TransactionScope) => {
        const store = ports.store(scope)
        return commitConversationSummary(record, await store.read(), summary, question, {
          permitted: (current) => ports.permitted(scope, current),
          actorHasBinding: async () => !!(await ports.activeBinding(scope)),
          save: store.save,
        })
      }
      return question ? ports.snapshot(commit) : ports.unit.run(commit)
    },
  })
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
