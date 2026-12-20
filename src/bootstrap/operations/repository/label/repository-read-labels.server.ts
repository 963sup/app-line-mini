import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import type { LabelTarget } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  readLabels,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/repository-classifications.server.ts'

export function readLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { target?: LabelTarget },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    readLabels(firestoreClassifications(adminFirestore(), access.scope).listLabels, intent.target),
  )
}
