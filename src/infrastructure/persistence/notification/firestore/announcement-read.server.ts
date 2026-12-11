import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** Announcement receipts are independent of Issue subscriptions and state. */
export function announcementReadReceipt(
  db: Firestore,
  tx: Transaction,
  recipientId: string,
  source: { ownerId: string; repositoryId: string; ownerGeneration: number; id: string },
) {
  const key = createHash('sha256')
    .update(
      JSON.stringify([
        'announcement',
        recipientId,
        source.ownerId,
        source.repositoryId,
        source.ownerGeneration,
        source.id,
      ]),
    )
    .digest('hex')
  const reference = db.collection('notificationThreads').doc(key)
  return {
    async read() {
      return (await tx.get(reference)).get('readVersion') as number | undefined
    },
    mark(version: number) {
      tx.set(reference, { recipientId, readVersion: version })
    },
  }
}
