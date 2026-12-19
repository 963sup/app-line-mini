import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  reviseWiki,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'
import type { WikiEdit } from '../../../../contexts/collaboration/repository/contracts/application.ts'

export function reviseWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & WikiEdit,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    reviseWiki(access.canManage, intent, firestoreWiki(adminFirestore(), access.scope).save),
  )
}
