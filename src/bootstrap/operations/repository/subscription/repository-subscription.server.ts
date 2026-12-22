import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { WatchPolicy } from '../../../../contexts/communication/contracts/notification-client.api.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { repositorySubscription } from '../../../dependencies/repository/firestore/repository-subscription.server.ts'

export function repositorySubscriptionForActor(
  actor: Principal,
  input: { subject: string; repositoryId: string; ownerId?: string; policy?: WatchPolicy },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return repositorySubscription(
    adminFirestore(),
    actor.subject,
    input.repositoryId,
    input.policy,
    input.ownerId,
  )
}
