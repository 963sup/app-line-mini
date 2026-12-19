import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  renameWiki,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'
import type { PathChange } from '../../../../contexts/collaboration/repository/contracts/application.ts'

export function renameWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & PathChange,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    renameWiki(access.canManage, intent, firestoreWiki(adminFirestore(), access.scope).rename),
  )
}
