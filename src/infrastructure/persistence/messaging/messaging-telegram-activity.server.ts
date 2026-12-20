import { firestoreTransaction } from '../../integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import { stableTupleKey } from '../firestore/firestore-stable-tuple-key.server.ts'
import { adminFirestore } from '../../integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { runFirestoreTransaction } from '../../integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'

type Attempt = {
  repositoryId: string
  eventId: string
  observedAt: number
  to: string
  bot: string
  sendBefore: number
  action: 'activity.checked-in' | 'activity.checked-out'
}
export function queueTelegramActivity(scope: TransactionScope, attempt: Attempt) {
  const { db, transaction } = firestoreTransaction(scope)
  const key = stableTupleKey([attempt.repositoryId, attempt.eventId])
  transaction.create(db.collection('telegramActivityDeliveries').doc(key), {
    ...attempt,
    state: 'pending',
    expiresAt: new Date(attempt.sendBefore + 48 * 60 * 60 * 1000),
  })
}
/** Claim once. An interrupted attempt cannot be sent again automatically. */
export function telegramActivityQueue(
  db = adminFirestore(),
  target?: { repositoryId: string; id: string },
) {
  const queue = db.collection('telegramActivityDeliveries')
  return {
    claim: () =>
      runFirestoreTransaction(db, async (tx) => {
        const row = target
          ? await tx.get(queue.doc(stableTupleKey([target.repositoryId, target.id])))
          : (await tx.get(queue.where('state', '==', 'pending').limit(1))).docs.at(0)
        const data = row?.data()
        if (!row || data?.state !== 'pending') return
        tx.update(row.ref, { state: 'unconfirmed' })
        if (
          typeof data.repositoryId !== 'string' ||
          typeof data.eventId !== 'string' ||
          row.id !== stableTupleKey([data.repositoryId, data.eventId]) ||
          !/^[a-f0-9-]{36}$/i.test(data.repositoryId) ||
          !/^[a-f0-9]{64}$/.test(data.eventId) ||
          !Number.isSafeInteger(data.observedAt) ||
          !Number.isSafeInteger(data.sendBefore) ||
          typeof data.to !== 'string' ||
          !/^[1-9]\d*$/.test(data.to) ||
          typeof data.bot !== 'string' ||
          !['activity.checked-in', 'activity.checked-out'].includes(data.action)
        )
          return null
        return { ...(data as Attempt), key: row.id }
      }),
    settle: async (key: string, state: 'accepted' | 'stopped') => {
      await queue.doc(key).update({ state })
    },
  }
}
