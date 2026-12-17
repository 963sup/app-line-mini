import type { ConversationPolicy } from '../../../domain/conversation/conversation.ts'

/** Conversation collection is available to managed, active organization repositories. */
export function permitsConversationScope(scope: {
  organizationOwned?: boolean
  archived?: boolean
}) {
  return scope.organizationOwned === true && scope.archived === false
}

/** Collection and delivery both require an unexpired policy and its exact active binding revision. */
export async function permitsConversationPolicy(
  policy: ConversationPolicy,
  now: number,
  activeBinding: () => Promise<{ revision: string } | undefined>,
) {
  if (policy.expiresAt <= now) return false
  const binding = await activeBinding()
  return binding !== undefined && binding.revision === policy.bindingRevision
}
