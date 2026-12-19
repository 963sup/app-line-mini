import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readPublicProfile } from '../../../../contexts/governance/iam/contracts/application.ts'
import { readFirestoreProfile } from '../../../../infrastructure/persistence/iam/firestore/follow.server.ts'

export async function readPublicProfileForActor(
  actor: Principal,
  input: { subject: string; profileId: string; tab?: 'following' | 'followers' },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readPublicProfile(
    actor,
    input.profileId,
    input.tab,
    readFirestoreProfile(adminFirestore(), actor.subject),
  )
}
