import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { manageLabels } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
import type { LabelWrite } from '../../../../contexts/repository/contracts/application.ts'
export async function manageLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & LabelWrite,
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return manageLabels(
    access.canManage,
    intent,
    firestoreClassifications(adminFirestore(), access.scope).saveLabel,
  )
}
