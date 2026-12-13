import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase/admin/firestore/transaction-scope.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'

/** Announcement receipts are independent of Issue subscriptions and state. */
export function announcementReadReceipt(
  db: Firestore,
  tx: Transaction,
  recipientId: string,
  source: {
    ownerId: string
    repositoryId: string
    ownerGeneration: number
    id: string
    kind?: 'discussion-announcement'
  },
) {
  const key = stableTupleKey([
    source.kind ?? 'announcement',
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

/** Share the caller's source-authorization snapshot and Notification receipt write. */
export function discussionAnnouncementReceipt(
  scope: TransactionScope,
  subject: string,
  source: { ownerId: string; repositoryId: string; ownerGeneration: number; id: string },
) {
  const { db, transaction } = firestoreTransaction(scope)
  return announcementReadReceipt(db, transaction, subject, {
    ...source,
    kind: 'discussion-announcement',
  })
}
