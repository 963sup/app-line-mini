import { mayWriteWiki } from '../../../../contexts/repository/contracts/application.ts'
import type { Firestore } from 'firebase-admin/firestore'
import { repositoryReader } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { wikiStore } from '../../../../infrastructure/persistence/repository/firestore/wiki.server.ts'
import { firestoreRepositories } from './repository.server.ts'
import type { RepositoryScope } from './repository.server.ts'

/** 由 Wiki Adapter 傳回當次交易範圍，避免在寫入前沿用過期的儲存庫授權。 */
export function firestoreWiki(db: Firestore, scope: RepositoryScope) {
  return wikiStore(db, scope.repositoryId, scope.subject, {
    mayRead: async (attempt) =>
      !!(await repositoryReader(attempt, firestoreRepositories).readable(
        scope.repositoryId,
        scope.subject,
      )),
    async mayWrite(attempt) {
      return mayWriteWiki(await repositoryReader(attempt, firestoreRepositories).scope(scope))
    },
  })
}
