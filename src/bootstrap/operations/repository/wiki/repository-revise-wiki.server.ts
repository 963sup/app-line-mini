import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  reviseWiki,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/repository-wiki.server.ts'
import type { WikiEdit } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function reviseWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & WikiEdit,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    reviseWiki(access.canManage, intent, firestoreWiki(adminFirestore(), access.scope).save),
  )
}
