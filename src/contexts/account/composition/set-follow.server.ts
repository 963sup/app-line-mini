import { identityFirestore } from '../../../integrations/firebase/admin/identity.server.ts'
import { canReadPublicProfile } from '../../iam/composition/account-access.server.ts'
import { execute } from '../application/commands/set-follow.ts'
import { setFirestoreFollow } from '../adapters/out/firestore-follow.server.ts'
export async function perform(
  actor: { subject: string },
  input: { subject: string; profileId: string; following: boolean },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return execute(
    actor.subject,
    input.profileId,
    input.following,
    canReadPublicProfile(actor.subject),
    setFirestoreFollow(identityFirestore(), actor.subject),
  )
}
