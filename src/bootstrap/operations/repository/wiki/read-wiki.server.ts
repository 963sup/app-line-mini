import type { Principal } from '../../../../core/identity/principal.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { resolveRepositoryOperationScope } from '../access.server.ts'
import {
  readWiki,
  withRepositoryAccess,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreWiki } from '../../../dependencies/repository/firestore/wiki.server.ts'

export function readWikiForActor(
  actor: Principal,
  intent: { subject: string; repositoryId: string } & { slug?: string; version?: number },
) {
  return withRepositoryAccess(resolveRepositoryOperationScope(actor, intent), (access) =>
    readWiki(firestoreWiki(adminFirestore(), access.scope).reader, intent.slug, intent.version),
  )
}
