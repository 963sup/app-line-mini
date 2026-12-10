/** @publicServerContract */
import type { TransactionScope } from '../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { governedAccountIds } from '../../dependencies/account/firestore/governance.server.ts'
export function affiliatedOrganizations(scope: TransactionScope, enterpriseId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return governedAccountIds(db, transaction, enterpriseId)
}
