import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

/** Retained announcements, including withdrawn and old generations, block deletion. */
export async function hasRepositoryAnnouncements(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const rows = await transaction.get(
    db.collection('contentAnnouncements').where('repositoryId', '==', repositoryId).limit(1),
  )
  return !rows.empty
}
