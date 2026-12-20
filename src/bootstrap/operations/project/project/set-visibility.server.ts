import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project.server.ts'
import { setProjectVisibilityForActor as apply } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import type { VisibilityChange } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

export function setProjectVisibilityForActor(actor: Principal, input: VisibilityChange) {
  return apply(
    actor.subject,
    input,
    resolveResourceWriteOwner,
    firestoreProjects(adminFirestore()).setVisibility,
  )
}
