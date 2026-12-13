import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { manageMilestones } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
import type { MilestoneWrite } from '../../../../contexts/repository/contracts/application.ts'
export async function manageMilestonesForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & MilestoneWrite,
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return manageMilestones(
    access.canManage,
    intent,
    firestoreClassifications(adminFirestore(), access.scope).saveMilestone,
  )
}
