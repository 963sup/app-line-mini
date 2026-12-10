/** @publicServerContract */
import { hasContractsForRepository } from '../../../infrastructure/persistence/contract/firestore/contract-records.server.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

export function repositoryHasContracts(
  scope: TransactionScope,
  repositoryId: string,
): Promise<boolean> {
  const { db, transaction } = firestoreTransaction(scope)
  return hasContractsForRepository(db, transaction, repositoryId)
}
