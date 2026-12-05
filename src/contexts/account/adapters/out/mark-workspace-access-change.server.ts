import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore'

export function markWorkspaceAccessChange(
  db: Firestore,
  transaction: Transaction,
  scopeId: string,
) {
  transaction.set(db.collection('workspaceAccessChanges').doc(scopeId), {
    changedAt: FieldValue.serverTimestamp(),
  })
}
