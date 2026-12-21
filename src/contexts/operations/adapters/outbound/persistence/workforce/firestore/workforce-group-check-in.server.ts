import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { GroupCheckInRecord } from '../../../../../contracts/workforce-persistence.api.ts'

/** Reuse the interaction key and transaction for deduplication and receipt creation. */
export function scopedGroupReceipt(scope: TransactionScope, destination: string, eventId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const digest = stableTupleKey([destination, eventId])
  const ref = db.collection('lineGroupInteractions').doc(digest)
  return {
    requestId: [
      digest.slice(0, 8),
      digest.slice(8, 12),
      digest.slice(12, 16),
      digest.slice(16, 20),
      digest.slice(20, 32),
    ].join('-'),
    exists: async () => (await transaction.get(ref)).exists,
    record: (entry: GroupCheckInRecord) => {
      transaction.create(ref, entry)
    },
  }
}
