import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  readDiscussionView,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreDiscussions } from '../../../dependencies/repository/firestore/discussions.server.ts'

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
