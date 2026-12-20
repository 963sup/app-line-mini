import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readRepositoryOwner } from '../../repository/repository-collaboration.server.ts'
import { readResourceOwnerAccess } from '../../iam/iam-resource-owner-access.server.ts'
import { manageRepositoryLinksForActor as apply } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { RepositoryLink } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'

export function manageRepositoryLinksForActor(
  actor: Principal,
  input: RepositoryLink & { subject: string },
) {
  return apply(actor.subject, input, {
    repositoryOwner: readRepositoryOwner,
    access: readResourceOwnerAccess,
    write: firestoreProjects(adminFirestore()).writeRepositoryLink,
  })
}
