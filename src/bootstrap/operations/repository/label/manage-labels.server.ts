import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  manageLabels,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
import type { LabelWrite } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function manageLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & LabelWrite,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    manageLabels(
      access.canManage,
      intent,
      firestoreClassifications(adminFirestore(), access.scope).saveLabel,
    ),
  )
}
