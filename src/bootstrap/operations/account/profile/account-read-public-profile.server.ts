import { ownershipInScope } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readPublicProfile } from '../../../../contexts/engagement/contracts/social-application.api.ts'
import { readFirestoreProfile } from '../../../../contexts/engagement/adapters/outbound/persistence/social/firestore/social-follow.server.ts'

export async function readPublicProfileForActor(
  actor: Principal,
  input: { subject: string; profileId: string; tab?: 'following' | 'followers' },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readPublicProfile(
    actor,
    input.profileId,
    input.tab,
    readFirestoreProfile(adminFirestore(), actor.subject, (scope, id) =>
      ownershipInScope(scope).readEffective(id),
    ),
  )
}
