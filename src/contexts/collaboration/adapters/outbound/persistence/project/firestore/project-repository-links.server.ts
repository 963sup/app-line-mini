import type { Firestore } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

export function projectRepositoryLinks(db: Firestore) {
  return db.collection('projectRepositoryLinks')
}

/** Read links before any writes. A deferred unlink is valid only for this attempt. */
export async function prepareRepositoryUnlink(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const links = await transaction.get(
    projectRepositoryLinks(db).where('repositoryId', '==', repositoryId),
  )
  return () => {
    const { transaction: active } = firestoreTransaction(scope)
    for (const link of links.docs) active.delete(link.ref)
  }
}
