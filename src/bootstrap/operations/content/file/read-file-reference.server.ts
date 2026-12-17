/** @publicServerContract */
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../../infrastructure/index.server.ts'
import { contentFileReferences } from '../../../../infrastructure/persistence/resource/firestore/file-references.server.ts'

export async function contentFileRevisionExists(
  scope: TransactionScope,
  repositoryId: string,
  fileId: string,
  revisionId: string,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return Boolean(
    await contentFileReferences(db).pinnedRevision(transaction, repositoryId, fileId, revisionId),
  )
}
