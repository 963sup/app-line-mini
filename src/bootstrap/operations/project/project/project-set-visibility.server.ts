import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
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
