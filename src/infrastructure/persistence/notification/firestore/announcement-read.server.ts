import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** Announcement receipts are independent of Issue subscriptions and state. */
export function announcementReadReceipt(
  db: Firestore,
  tx: Transaction,
  recipientId: string,
  source: { ownerId: string; repositoryId: string; ownerGeneration: number; id: string },
) {
  const key = stableTupleKey([
    'announcement',
    recipientId,
    source.ownerId,
    source.repositoryId,
    source.ownerGeneration,
    source.id,
  ])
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
