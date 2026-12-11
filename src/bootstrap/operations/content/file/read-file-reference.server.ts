/** @publicServerContract */
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { contentFileReferences } from '../../../../infrastructure/persistence/content/firestore/file-references.server.ts'

export async function contentFileRevisionExists(
  scope: TransactionScope,
  repositoryId: string,
  fileId: string,
  revisionId: string,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return (
    (await contentFileReferences(db).revision(transaction, repositoryId, revisionId))?.fileId ===
    fileId
  )
}
