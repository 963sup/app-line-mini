import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { readRepositoryOwner } from '../../repository/collaboration.server.ts'
import { readResourceOwnerAccess } from '../../iam/resource-owner-access.server.ts'
import { manageRepositoryLinks } from '../../../../contexts/project/contracts/application.ts'
import type { RepositoryLink } from '../../../../contexts/project/contracts/application.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'

export async function manageRepositoryLinksForActor(
  actor: Principal,
  input: RepositoryLink & { subject: string },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  const db = adminFirestore()
  const ownerId = await readRepositoryOwner(input.repositoryId, actor.subject)
  const scope = ownerId && (await readResourceOwnerAccess(actor.subject, ownerId))
  if (!scope) return { status: 'not-found' } as const
  return manageRepositoryLinks(
    input,
    scope.canManage,
    firestoreProjects(db).writeRepositoryLink(actor.subject, scope),
  )
}
