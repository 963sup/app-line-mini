import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  readMilestones,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/repository-classifications.server.ts'

export function readMilestonesForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { issueId?: string },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    readMilestones(
      firestoreClassifications(adminFirestore(), access.scope).listMilestones,
      intent.issueId,
    ),
  )
}
