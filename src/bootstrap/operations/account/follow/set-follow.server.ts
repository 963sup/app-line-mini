import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { canReadPublicProfile } from '../../iam/account-access.server.ts'
import { setFollow } from '../../../../contexts/account/contracts/application.ts'
import { setFirestoreFollow } from '../../../../infrastructure/persistence/account/firestore/follow.server.ts'
export async function setFollowForActor(
  actor: Principal,
  input: { subject: string; profileId: string; following: boolean },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return setFollow(
    actor.subject,
    input.profileId,
    input.following,
    canReadPublicProfile(actor.subject),
    setFirestoreFollow(adminFirestore(), actor.subject),
  )
}
