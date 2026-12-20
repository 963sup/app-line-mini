import { privateAccess } from '../domain/channel-conversation-private-access.policy.ts'
import type { ConversationInput } from '../ports/inbound/channel-conversation-operation.in-port.ts'
import type { Conversation } from '../domain/channel-conversation.aggregate.ts'
import type { ConversationEvidenceStore } from '../ports/outbound/channel-evidence-store.out-port.ts'
import { searchEvidence } from './channel-search-evidence.query.ts'

export async function privateSearch(
  subject: string,
  input: Extract<ConversationInput, { action: 'conversation-private-search' }>,
  open: (
    groupId: string,
  ) => Promise<
    { record: Conversation; evidence: ConversationEvidenceStore; permitted: boolean } | undefined
  >,
) {
  const results = []
  for (const { groupId, policyId } of [input, ...input.groups]) {
    const group = await open(groupId)
    if (
      !group ||
      !privateAccess(
        subject,
        group.record.policy.subject,
        group.record.policy.id,
        policyId,
        group.permitted,
      )
    )
      return { status: 'forbidden' } as const
    const { privateNote, policy, questionCalls = 0, questionCharacters = 0 } = group.record
    if (groupId === input.groupId && policy.resource.id !== input.resource.id)
      return { status: 'conflict' } as const
    const hits = await searchEvidence(group.evidence, policyId, input.query, 5, policy)
    results.push({
      groupId,
      policyId,
      ...hits,
      ...(privateNote?.includes(input.query) && { privateNote }),
      questionCalls,
      questionCharacters,
    })
  }
  return { status: 'ok', results } as const
}
