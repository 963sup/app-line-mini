/** @publicServerContract */
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

import * as notifications from '../../../infrastructure/persistence/notification/firestore/cleanup.server.ts'

export async function prepareRepositorySubscriptionRemoval(
  scope: TransactionScope,
  repositoryId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  return notifications.prepareRepositorySubscriptionRemoval(db, transaction, repositoryId)
}

export async function repositoryWatchers(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return notifications.repositoryWatchers(db, transaction, repositoryId)
}
