import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import { manageDiscussions } from '../../../../contexts/repository/contracts/application.ts'
import { firestoreDiscussions } from '../../../dependencies/repository/firestore/discussions.server.ts'
import { repositoryEventBus } from '../../../events/repository-event-bus.server.ts'
import type { DiscussionCommand } from '../../../../contexts/repository/contracts/application.ts'
export async function manageDiscussionsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & DiscussionCommand,
) {
  const access = await resolveRepositoryOperationScope(actor, intent)
  if (access.status !== 'ok') return access
  return manageDiscussions(
    access.canManage,
    intent,
    firestoreDiscussions(adminFirestore(), access.scope, repositoryEventBus()).submit,
  )
}
