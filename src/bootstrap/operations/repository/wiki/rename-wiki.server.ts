import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { renameWiki } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'
import type { PathChange } from '../../../../contexts/repository/contracts/application.ts'
export async function renameWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & PathChange,
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return renameWiki(access.canManage, intent, firestoreWiki(adminFirestore(), access.scope).rename)
}
