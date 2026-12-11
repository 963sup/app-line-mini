/** @publicServerContract */
import { firestoreTransaction } from '../../../infrastructure/integrations/firebase/admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/scope.ts'

import * as notifications from '../../../infrastructure/persistence/notification/firestore/cleanup.server.ts'

export async function prepareThreadRemoval(scope: TransactionScope, recipientId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  return notifications.prepareThreadRemoval(db, transaction, recipientId)
}
