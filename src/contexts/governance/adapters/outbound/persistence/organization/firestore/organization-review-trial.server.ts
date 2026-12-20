import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { TrialCase } from '../../../../../contracts/organization-public.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'

/** Single development pair per trial. Keep accepted transitions and their receipts together. */
export function trialStore(scope: TransactionScope, key: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const root = db.collection('accountReviewTrials').doc(key)
  return {
    async read() {
      const snapshot = await transaction.get(root)
      return snapshot.data() as TrialCase | undefined
    },
    async seen(id: string) {
      return (await transaction.get(root.collection('events').doc(id))).exists
    },
    record(id: string, next?: TrialCase) {
      transaction.create(root.collection('events').doc(id), { next: next ?? null })
      if (next) transaction.set(root, next)
    },
  }
}
