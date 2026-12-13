import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { readDiscussions } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreDiscussions } from '../../../dependencies/repository/firestore/discussions.server.ts'
export async function readDiscussionsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { number?: number },
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  const result = await readDiscussions(
    firestoreDiscussions(adminFirestore(), access.scope).reader,
    intent.number,
  )
  // This presentation snapshot cannot authorize a mutation; each source command rechecks its role.
  return result.status === 'ok'
    ? {
        ...result,
        capabilities: {
          canManage: access.canManage && !access.archived,
          canPublishAnnouncement: access.canMaintain,
          archived: access.archived,
        },
      }
    : result
}
