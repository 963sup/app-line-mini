import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** Retained announcements, including withdrawn and old generations, block deletion. */
export async function hasRepositoryAnnouncements(
  db: Firestore,
  tx: Transaction,
  repositoryId: string,
) {
  const rows = await tx.get(
    db.collection('contentAnnouncements').where('repositoryId', '==', repositoryId).limit(1),
  )
  return !rows.empty
}
