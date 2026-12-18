import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'

/** Retained announcements, including withdrawn and old generations, block deletion. */
export async function hasRepositoryAnnouncements(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const rows = await transaction.get(
    db.collection('contentAnnouncements').where('repositoryId', '==', repositoryId).limit(1),
  )
  return !rows.empty
}
