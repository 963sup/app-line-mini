import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { setProjectVisibility } from '../../../../contexts/project/contracts/application.ts'
import type { VisibilityChange } from '../../../../contexts/project/contracts/application.ts'
export async function setProjectVisibilityForActor(actor: Principal, input: VisibilityChange) {
  const owner = await resolveResourceWriteOwner(
    actor.subject,
    input.ownerId === actor.subject ? undefined : input.ownerId,
  )
  return setProjectVisibility(
    actor.subject,
    input,
    owner,
    firestoreProjects(adminFirestore()).setVisibility,
  )
}
