import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveResourceWriteOwner } from '../../iam/iam-resource-owner-access.server.ts'
import { firestoreProjects } from '../../../dependencies/project/firestore/project-main.server.ts'
import { commitOwnerVisibility } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { VisibilityChange } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'

export function setProjectVisibilityForActor(actor: Principal, input: VisibilityChange) {
  return commitOwnerVisibility(
    actor.subject,
    input,
    resolveResourceWriteOwner,
    firestoreProjects(adminFirestore()).setVisibility,
  )
}
