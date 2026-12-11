import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { setRepositoryVisibility } from '../../../../contexts/repository/contracts/application.ts'
import type { VisibilityChange } from '../../../../contexts/repository/contracts/application.ts'
export async function setRepositoryVisibilityForActor(actor: Principal, input: VisibilityChange) {
  const owner = await resolveResourceWriteOwner(
    actor.subject,
    input.ownerId === actor.subject ? undefined : input.ownerId,
  )
  return setRepositoryVisibility(
    actor.subject,
    input,
    owner,
    firestoreRepositories(adminFirestore()).setVisibility,
  )
}
