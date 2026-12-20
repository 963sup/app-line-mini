import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  manageMilestones,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
import type { MilestoneWrite } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function manageMilestonesForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & MilestoneWrite,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    manageMilestones(
      access.canManage,
      intent,
      firestoreClassifications(adminFirestore(), access.scope).saveMilestone,
    ),
  )
}
