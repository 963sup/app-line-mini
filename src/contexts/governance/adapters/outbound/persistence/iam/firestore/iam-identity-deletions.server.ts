import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { IdentityDeletionDelivery } from '../../../../../contracts/iam-persistence.api.ts'

const leaseDuration = 5 * 60_000

export function enqueueIdentityDeletion(scope: TransactionScope, uid: string) {
  const { db, transaction } = firestoreTransaction(scope)
  transaction.create(db.collection('accountIdentityDeletions').doc(uid), {
    attempt: 0,
    available: Date.now(),
  })
}

export function identityDeletions(db: Firestore, clock = Date.now) {
  const pending = db.collection('accountIdentityDeletions')

  async function settle(uid: string, attempt: number, delivered: boolean) {
    const job = pending.doc(uid)
    await runFirestoreTransaction(db, async (transaction) => {
      if ((await transaction.get(job)).get('attempt') !== attempt) return
      if (delivered) transaction.delete(job)
      else transaction.update(job, { available: clock() + 60_000 })
    })
  }

  return {
    async due() {
      const result = await pending
        .where('available', '<=', clock())
        .orderBy('available')
        .limit(20)
        .get()
      return result.docs.map(({ id }) => id)
    },
    async claim(uid) {
      const job = pending.doc(uid)
      return runFirestoreTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(job)
        const now = clock()
        const available: unknown = snapshot.get('available')
        const previous: unknown = snapshot.get('attempt')
        if (typeof available !== 'number' || available > now || typeof previous !== 'number')
          return undefined
        const attempt = previous + 1
        transaction.update(job, { attempt, available: now + leaseDuration })
        return attempt
      })
    },
    complete: (uid, attempt) => settle(uid, attempt, true),
    retry: (uid, attempt) => settle(uid, attempt, false),
  } satisfies Omit<IdentityDeletionDelivery, 'deleteIdentity'> & {
    due: () => Promise<Array<string>>
  }
}
