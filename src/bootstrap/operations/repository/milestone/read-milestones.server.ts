import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { readMilestones } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
export async function readMilestonesForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { issueId?: string },
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return readMilestones(
    firestoreClassifications(adminFirestore(), access.scope).listMilestones,
    intent.issueId,
  )
}
