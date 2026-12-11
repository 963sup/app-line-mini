import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { IssueClosed } from '../../../../contexts/repository/contracts/index.ts'
import { evaluateIssueAchievement } from '../../../../contexts/account/contracts/persistence.ts'

export function recordIssueAchievement(
  db: Firestore,
  transaction: Transaction,
  event: IssueClosed,
) {
  return evaluateIssueAchievement(
    { ...event, completed: event.reason === 'completed' },
    async (uid) => (await transaction.get(db.collection('users').doc(uid))).exists,
    async (uid, badge, earnedAt) => {
      const ref = db.collection('users').doc(uid).collection('achievements').doc(badge)
      const existing = await transaction.get(ref)
      if (existing.exists) {
        if (earnedAt < existing.get('earnedAt')) transaction.update(ref, { earnedAt })
        return 'already-earned'
      }
      transaction.create(ref, { earnedAt })
      return 'earned'
    },
  )
}
