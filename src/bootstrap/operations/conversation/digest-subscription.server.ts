import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import type { DigestSubscriptionOperation } from '../../../contexts/conversation/contracts/operations/digest-subscription/digest-subscription.contract.ts'
import { operateConversation } from '../line-messaging/line-conversation.server.ts'

/** Preserves the same source policy and recipient verification used by the LINE compatibility API. */
export async function operateDigestSubscription(
  { subject }: Principal,
  input: DigestSubscriptionOperation,
  db?: Parameters<typeof operateConversation>[2],
) {
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  const { destination, groupId, resource } = input
  const scope = { destination, groupId, resource }
  if (input.action === 'read')
    return operateConversation(subject, { ...scope, action: 'conversation-digest-settings' }, db)
  const result = await operateConversation(
    subject,
    {
      ...scope,
      action: 'conversation-set-digest',
      policyId: input.policyId,
      version: input.version,
      recipient: input.action === 'subscribe' ? input.recipient : null,
      notice: input.action === 'subscribe' ? input.notice : undefined,
    },
    db,
  )
  if (result.status !== 'ok') return { status: result.status } as const
  return {
    status: 'ok',
    state: input.action === 'subscribe' ? 'subscribed' : 'cancelled',
    policyId: input.policyId,
  } as const
}
