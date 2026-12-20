import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { GroupCheckInRecord } from '../../../../../contracts/workforce-persistence.api.ts'

function groupCheckInReceipt(db: Firestore, destination: string, eventId: string) {
  const id = stableTupleKey([destination, eventId])
  const ref = db.collection('lineGroupInteractions').doc(id)
  return {
    id,
    async exists(tx: Transaction) {
      return (await tx.get(ref)).exists
    },
    record(tx: Transaction, entry: GroupCheckInRecord) {
      tx.create(ref, entry)
    },
  }
}

/** Reuse the interaction key and transaction for deduplication and receipt creation. */
export function scopedGroupReceipt(scope: TransactionScope, destination: string, eventId: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const receipt = groupCheckInReceipt(db, destination, eventId)
  const digest = receipt.id
  return {
    requestId: [
      digest.slice(0, 8),
      digest.slice(8, 12),
      digest.slice(12, 16),
      digest.slice(16, 20),
      digest.slice(20, 32),
    ].join('-'),
    exists: () => receipt.exists(transaction),
    record: (entry: GroupCheckInRecord) => receipt.record(transaction, entry),
  }
}
