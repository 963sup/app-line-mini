import type { Principal } from '../../../../core/identity/principal.ts'
import type { LabelTarget } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  readLabels,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'

export function readLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { target?: LabelTarget },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    readLabels(firestoreClassifications(adminFirestore(), access.scope).listLabels, intent.target),
  )
}
