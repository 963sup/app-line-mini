import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { WatchPolicy } from '../../../../contexts/communication/notification/contracts/client.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { repositorySubscription } from '../../../dependencies/repository/firestore/repository-subscription.server.ts'

export function repositorySubscriptionForActor(
  actor: Principal,
  input: { subject: string; repositoryId: string; watching?: boolean; policy?: WatchPolicy },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return repositorySubscription(
    adminFirestore(),
    actor.subject,
    input.repositoryId,
    input.policy ?? input.watching,
  )
}
