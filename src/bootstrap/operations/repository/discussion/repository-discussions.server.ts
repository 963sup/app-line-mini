import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  manageDiscussions,
  readDiscussionView,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreDiscussions } from '../../../dependencies/repository/firestore/repository-discussions.server.ts'
import { repositoryEventBus } from '../../../events/bootstrap-repository-event-bus.server.ts'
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

export function readDiscussionsForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { number?: number },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    readDiscussionView(
      firestoreDiscussions(adminFirestore(), access.scope).reader,
      intent.number,
      access,
    ),
  )
}
