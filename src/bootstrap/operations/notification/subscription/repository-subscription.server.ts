import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { repositorySubscription } from '../../../dependencies/notification/firestore/repository-subscription.server.ts'
export function repositorySubscriptionForActor(
  actor: { subject: string },
  input: { subject: string; repositoryId: string; watching?: boolean },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return repositorySubscription(adminFirestore(), actor.subject, input.repositoryId, input.watching)
}
