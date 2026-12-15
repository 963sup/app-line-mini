import { FieldValue, type Firestore, type Transaction } from 'firebase-admin/firestore'

/** A local wake-up only. The same transaction commits the source; no payload or actor is replicated. */
export function markCollaborationChange(
  db: Firestore,
  transaction: Transaction,
  repositoryId: string,
) {
  transaction.set(
    db.collection('repositories').doc(repositoryId).collection('changes').doc('collaboration'),
    {
      changedAt: FieldValue.serverTimestamp(),
    },
  )
}
