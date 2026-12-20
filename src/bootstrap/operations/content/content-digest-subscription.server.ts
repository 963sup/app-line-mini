import { manageDigestSubscription } from '../../../contexts/communication/contracts/channel-application.api.ts'
import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import type { DigestSubscriptionOperation } from '../../../contexts/collaboration/contracts/repository-digest-subscription-digest-subscription.contract.ts'
import { operateConversation } from '../line-messaging/line-messaging-line-conversation.server.ts'

/** Preserves the same source policy and recipient verification used by the LINE compatibility API. */
export async function operateDigestSubscription(
  { subject }: Principal,
  input: DigestSubscriptionOperation,
  db?: Parameters<typeof operateConversation>[2],
) {
  return manageDigestSubscription(subject, input, (command) =>
    operateConversation(subject, command, db),
  )
}
