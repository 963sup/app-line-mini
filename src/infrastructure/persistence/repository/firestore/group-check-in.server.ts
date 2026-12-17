import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { GroupCheckInRecord } from '../../../../contexts/resource/contracts/persistence.ts'

export function groupCheckInReceipt(db: Firestore, destination: string, eventId: string) {
  const id = createHash('sha256')
    .update(JSON.stringify([destination, eventId]))
    .digest('hex')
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
