import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { changeRepositoryVisibility } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { VisibilityChange } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export async function setRepositoryVisibilityForActor(actor: Principal, input: VisibilityChange) {
  return changeRepositoryVisibility(
    actor.subject,
    input,
    resolveResourceWriteOwner,
    firestoreRepositories(adminFirestore()).setVisibility,
  )
}
