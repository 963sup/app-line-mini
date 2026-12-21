import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { resolveRepositoryOperationScope } from '../repository-access.server.ts'
import {
  commitRepositoryWrite,
  renameWiki,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/repository-wiki.server.ts'
import type {
  PathChange,
  WikiEdit,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'

export function reviseWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & WikiEdit,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    commitRepositoryWrite(
      intent,
      access.canManage,
      firestoreWiki(adminFirestore(), access.scope).save,
    ),
  )
}

export function renameWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & PathChange,
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    renameWiki(access.canManage, intent, firestoreWiki(adminFirestore(), access.scope).rename),
  )
}
