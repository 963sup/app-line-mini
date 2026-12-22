import {
  firestoreGistLibrary,
  publicGistCount,
} from '../../../../contexts/collaboration/adapters/outbound/persistence/gist/firestore/gist-gists.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import {
  firestoreOwnership,
  ownershipInScope,
} from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { firebaseSecondFactorEnrolled } from '../../../../infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  readPublicProfile,
  setFollow,
} from '../../../../contexts/engagement/contracts/social-application.api.ts'
import {
  publicFollowCounts,
  readFirestoreProfile,
  setFirestoreFollow,
} from '../../../../contexts/engagement/adapters/outbound/persistence/social/firestore/social-follow.server.ts'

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

export async function setFollowForActor(
  actor: Principal,
  input: { subject: string; profileId: string; following: boolean },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return setFollow(
    actor.subject,
    input.profileId,
    input.following,
    undefined,
    setFirestoreFollow(adminFirestore(), actor.subject),
  )
}

/** Personal publication and membership counts are visible only to the account holder. */
export async function ownPublicationCounts({ subject }: Principal) {
  const db = adminFirestore()
  const [library, two_factor_authentication, counts] = await Promise.all([
    firestoreGistLibrary(db).read(subject),
    firebaseSecondFactorEnrolled(subject),
    firestoreOwnership(db)
      .membershipSummaries(subject)
      .then((accounts) =>
        firestoreRepositories(db).personalRepositoryCounts(
          subject,
          accounts.map((x) => x.id).filter((id) => id.startsWith('organization:')),
        ),
      ),
  ])
  if (!library) return
  const public_gists = library.gists.filter((gist) => gist.public === true).length
  return {
    ...counts,
    two_factor_authentication,
    public_gists,
    private_gists: library.gists.length - public_gists,
  }
}
export async function organizationPublication(ownerId: string) {
  const db = adminFirestore()
  const [dates, public_repos, public_gists, social] = await Promise.all([
    firestoreOwnership(db).organizationDates(ownerId),
    firestoreRepositories(db).publicRepositoryCount(ownerId),
    publicGistCount(db, ownerId),
    publicFollowCounts(db, ownerId),
  ])
  if (!dates) return
  // Active organizations support organization projects and same-owner repository links.
  return {
    ...dates,
    ...social,
    public_repos,
    public_gists,
    has_organization_projects: true,
    has_repository_projects: true,
  }
}

export function teamRepositoryCount(
  actor: Principal,
  ownerId: string,
  teamId: string,
  incarnation: string,
) {
  return firestoreRepositories(adminFirestore()).teamRepositoryCount(
    actor.subject,
    ownerId,
    teamId,
    incarnation,
  )
}
