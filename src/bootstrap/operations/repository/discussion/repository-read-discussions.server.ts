import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  readDiscussionView,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreDiscussions } from '../../../dependencies/repository/firestore/repository-discussions.server.ts'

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
