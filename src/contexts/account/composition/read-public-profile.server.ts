import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { canReadPublicProfile } from '../../iam/composition/account-access.server.ts'
import { execute } from '../application/queries/read-public-profile.ts'
import { readFirestoreProfile } from '../adapters/out/firestore-follow.server.ts'
export async function perform(
  actor: { subject: string },
  input: { subject: string; profileId: string; tab?: 'following' | 'followers' },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return execute(
    canReadPublicProfile(actor.subject),
    input.profileId,
    input.tab,
    readFirestoreProfile(identityFirestore(), actor.subject),
  )
}
