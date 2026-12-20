import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  manageDiscussions,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreDiscussions } from '../../../dependencies/repository/firestore/discussions.server.ts'
import { repositoryEventBus } from '../../../events/repository-event-bus.server.ts'
import type { DiscussionCommand } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function manageDiscussionsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & DiscussionCommand,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    manageDiscussions(
      access.canManage,
      intent,
      firestoreDiscussions(adminFirestore(), access.scope, repositoryEventBus()).submit,
    ),
  )
}
