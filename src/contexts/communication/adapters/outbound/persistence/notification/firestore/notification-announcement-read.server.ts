import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { Firestore } from 'firebase-admin/firestore'

type ReceiptSource = {
  ownerId: string
  repositoryId: string
  ownerGeneration: number
  id: string
  kind?: 'discussion-announcement'
}

function receiptReference(db: Firestore, recipientId: string, source: ReceiptSource) {
  const key = stableTupleKey([
    source.kind ?? 'announcement',
    recipientId,
    source.ownerId,
    source.repositoryId,
    source.ownerGeneration,
    source.id,
  ])
  return db.collection('notificationThreads').doc(key)
}

/** Read receipt versions in input order; the caller supplies authorized source records in the same transaction. */
export async function readAnnouncementReceipts(
  scope: TransactionScope,
  recipientId: string,
  sources: ReadonlyArray<ReceiptSource>,
) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const refs = sources.map((source) => receiptReference(db, recipientId, source))
  const versions = new Map<string, number | undefined>()
  for (let offset = 0; offset < refs.length; offset += 100) {
    const snapshots = await tx.getAll(...refs.slice(offset, offset + 100), {
      fieldMask: ['readVersion'],
    })
    for (const snapshot of snapshots)
      versions.set(snapshot.id, snapshot.get('readVersion') as number | undefined)
  }
  return refs.map((ref) => versions.get(ref.id))
}

/** Announcement receipts are independent of Issue subscriptions and state. */
export function announcementReadReceipt(
  scope: TransactionScope,
  recipientId: string,
  source: ReceiptSource,
) {
  const { db, transaction: tx } = firestoreTransaction(scope)
  const reference = receiptReference(db, recipientId, source)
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
  return announcementReadReceipt(scope, subject, {
    ...source,
    kind: 'discussion-announcement',
  })
}
