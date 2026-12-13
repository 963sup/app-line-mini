import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { readWiki } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'
export async function readWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { slug?: string; version?: number },
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return readWiki(firestoreWiki(adminFirestore(), access.scope).reader, intent.slug, intent.version)
}
