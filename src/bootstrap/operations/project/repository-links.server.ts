/** @publicServerContract */
import { prepareRepositoryUnlink } from '../../../infrastructure/persistence/project/firestore/repository-links.server.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export async function prepareProjectRepositoryUnlink(
  scope: TransactionScope,
  repositoryId: string,
): Promise<() => void> {
  const { db, transaction } = firestoreTransaction(scope)
  const unlink = await prepareRepositoryUnlink(db, transaction, repositoryId)
  return () => {
    firestoreTransaction(scope)
    unlink()
  }
}
