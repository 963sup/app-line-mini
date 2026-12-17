import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** Join the subscriber transaction. Out-of-order delivery must preserve the earliest occurrence. */
export async function awardIssueBadgeOnce(
  db: Firestore,
  transaction: Transaction,
  uid: string,
  badge: 'first-completed-issue',
  earnedAt: number,
) {
  const ref = db.collection('users').doc(uid).collection('achievements').doc(badge)
  const existing = await transaction.get(ref)
  if (existing.exists) {
    if (earnedAt < existing.get('earnedAt')) transaction.update(ref, { earnedAt })
    return 'already-earned' as const
  }
  transaction.create(ref, { earnedAt })
  return 'earned' as const
}
