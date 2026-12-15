import { FieldValue } from 'firebase-admin/firestore'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

export function markAccountAccessChange(db: Firestore, transaction: Transaction, scopeId: string) {
  transaction.set(db.collection('workspaceAccessChanges').doc(scopeId), {
    changedAt: FieldValue.serverTimestamp(),
  })
}
