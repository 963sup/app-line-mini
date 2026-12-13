import type { Principal } from '../../../../core/identity/principal.ts'
import type { LabelTarget } from '../../../../contexts/repository/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { readLabels } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreClassifications } from '../../../dependencies/repository/firestore/classifications.server.ts'
export async function readLabelsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { target?: LabelTarget },
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return readLabels(
    firestoreClassifications(adminFirestore(), access.scope).listLabels,
    intent.target,
  )
}
