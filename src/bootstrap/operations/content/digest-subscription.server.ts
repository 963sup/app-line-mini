import { manageDigestSubscription } from '../../../contexts/communication/channel/contracts/application.ts'
import type { Principal } from '../../../core/identity/principal.ts'
import type { DigestSubscriptionOperation } from '../../../contexts/collaboration/repository/contracts/operations/digest-subscription/digest-subscription.contract.ts'
import { operateConversation } from '../line-messaging/line-conversation.server.ts'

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
