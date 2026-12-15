import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type { GroupCheckInRecord } from '../../../../contexts/repository/contracts/persistence.ts'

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
