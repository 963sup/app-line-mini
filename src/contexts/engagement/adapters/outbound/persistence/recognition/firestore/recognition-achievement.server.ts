import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

/** Join the subscriber transaction. Out-of-order delivery must preserve the earliest occurrence. */
export async function awardIssueBadgeOnce(
  scope: TransactionScope,
  uid: string,
  badge: 'first-completed-issue',
  earnedAt: number,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db.collection('users').doc(uid).collection('achievements').doc(badge)
  const existing = await transaction.get(ref)
  if (existing.exists) {
    if (earnedAt < existing.get('earnedAt')) transaction.update(ref, { earnedAt })
    return 'already-earned' as const
  }
  transaction.create(ref, { earnedAt })
  return 'earned' as const
}
