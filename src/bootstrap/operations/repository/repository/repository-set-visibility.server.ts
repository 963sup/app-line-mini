import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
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
