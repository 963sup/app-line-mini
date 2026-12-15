import { FieldValue } from 'firebase-admin/firestore'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** One server clock per source and audience. No raw facts or private identifiers in the payload. */
export function markChange(
  db: Firestore,
  tx: Transaction,
  id: string,
  channel:
    | 'collaboration'
    | 'versions'
    | 'actions'
    | 'traffic'
    | 'activity'
    | 'metadata'
    | 'repositories',
  actor?: string,
) {
  if (channel === 'repositories') {
    tx.set(db.collection('repositoryDirectoryChanges').doc(id), {
      changedAt: FieldValue.serverTimestamp(),
    })
    return
  }
  const parent = db.collection('repositories').doc(id)
  const ref = actor
    ? parent.collection('activityChanges').doc(actor)
    : parent.collection('changes').doc(channel)
  tx.set(ref, { changedAt: FieldValue.serverTimestamp() })
}
