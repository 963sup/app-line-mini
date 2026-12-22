import type { AdminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { repositoryReader } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import { wikiStore } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-wiki.server.ts'
import { firestoreRepositories } from './repository-main.server.ts'
import type { RepositoryScope } from './repository-main.server.ts'

/** 由 Wiki Adapter 傳回當次交易範圍，避免在寫入前沿用過期的儲存庫授權。 */
export function firestoreWiki(db: AdminFirestore, scope: RepositoryScope) {
  return wikiStore(db, scope.repositoryId, scope.subject, {
    mayRead: async (attempt) =>
      !!(await repositoryReader(attempt, firestoreRepositories).readable(
        scope.repositoryId,
        scope.subject,
      )),
    writeSource: (attempt) => repositoryReader(attempt, firestoreRepositories).scope(scope),
  })
}
