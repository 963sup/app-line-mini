import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  manageLabels,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/repository-classifications.server.ts'
import type { LabelWrite } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function manageLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & LabelWrite,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    manageLabels(
      intent,
      access.canManage,
      firestoreClassifications(adminFirestore(), access.scope).saveLabel,
    ),
  )
}
