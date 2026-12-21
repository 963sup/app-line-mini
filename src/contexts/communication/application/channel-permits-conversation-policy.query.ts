import type { CurrentConversationRevision } from '../ports/outbound/channel-current-revision.out-port.ts'
import type { Conversation, ConversationPolicy } from '../domain/channel-conversation.aggregate.ts'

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
  if (!Number.isFinite(now) || !Number.isFinite(policy.expiresAt) || policy.expiresAt <= now)
    return false
  if (typeof policy.bindingRevision !== 'string' || !policy.bindingRevision) return false
  const binding = await activeBinding()
  return binding !== undefined && binding.revision === policy.bindingRevision
}

/** Processing follows a fixed policy generation; personal projections follow its owner.
 * Paid work and provider results may pin both identities and the prepared source revision.
 * Always recheck binding and expiry in the caller's snapshot. */
export async function authorizedConversation(
  record: Conversation | undefined,
  expected: ({ policyId: string } | { subject: string }) & { revision?: number },
  permitted: (current: Conversation) => Promise<boolean>,
) {
  if (
    !record ||
    ('policyId' in expected && record.policy.id !== expected.policyId) ||
    ('subject' in expected && record.policy.subject !== expected.subject) ||
    ('revision' in expected && record.revision !== expected.revision)
  )
    return
  if (await permitted(record)) return record
}

/** Require current management of an active organization repository before consulting the group binding. */
export async function activeConversationBinding(
  resolve: () => Promise<
    | {
        status: 'ok'
        target: {
          ownerId: string
          incarnation?: string
          organizationOwned?: boolean
          archived?: boolean
        }
      }
    | { status: 'invalid' | 'forbidden' | 'not-found' }
  >,
  binding: CurrentConversationRevision,
) {
  const resolved = await resolve()
  if (resolved.status === 'ok' && permitsConversationScope(resolved.target))
    return binding(resolved.target)
}
