import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

/** Account cleanup also removes personal threads. Repository cleanup targets its Watch rows only. */
export async function prepareSubscriptionRemoval(
  scope: TransactionScope,
  target: { recipientId: string } | { repositoryId: string },
) {
  const { db, transaction } = firestoreTransaction(scope)
  const threads =
    'recipientId' in target
      ? await transaction.get(
          db.collection('notificationThreads').where('recipientId', '==', target.recipientId),
        )
      : undefined
  const watches = db.collection('repositorySubscriptions')
  const subscriptions = await transaction.get(
    'recipientId' in target
      ? watches.where('subject', '==', target.recipientId)
      : watches.where('repositoryId', '==', target.repositoryId),
  )
  return () => {
    const active = firestoreTransaction(scope).transaction
    for (const doc of threads?.docs ?? []) active.delete(doc.ref)
    for (const doc of subscriptions.docs) active.delete(doc.ref)
  }
}

/** 在來源交易的快照中依固定順序列出追蹤者。 */
export async function repositoryWatchers(scope: TransactionScope, repositoryId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const records = await transaction.get(
    db
      .collection('repositorySubscriptions')
      .where('repositoryId', '==', repositoryId)
      .select('subject'),
  )
  return records.docs.map((record) => String(record.get('subject'))).sort()
}
