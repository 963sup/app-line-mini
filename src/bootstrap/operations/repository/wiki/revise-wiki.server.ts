import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { reviseWiki } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'
import type { WikiEdit } from '../../../../contexts/repository/contracts/application.ts'
export async function reviseWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & WikiEdit,
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return reviseWiki(access.canManage, intent, firestoreWiki(adminFirestore(), access.scope).save)
}
