import {
  matchesNativeKey,
  matchesRepositoryRecord,
} from '../../../../../../../infrastructure/persistence/firestore/firestore-repository-record.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { FieldPath, FieldValue, Timestamp } from 'firebase-admin/firestore'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore'
import type {
  Announcement,
  AnnouncementStore,
} from '../../../../../contracts/repository-persistence.api.ts'

export function announcementStore(
  attempt: TransactionScope,
  { ownerId, repositoryId, id }: { ownerId: string; repositoryId: string; id: string },
  ownerGeneration: number,
): AnnouncementStore {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const key = stableTupleKey([ownerId, repositoryId, id])
  const reference = db.collection('contentAnnouncements').doc(key)
  // Keep Firestore metadata out of versioned command responses.
  let publication: Timestamp | undefined
  return {
    async read() {
      const snapshot = await tx.get(reference)
      publication = snapshot.get('publication') ?? snapshot.createTime
      const record = snapshot.data() as (Announcement & { ownerGeneration: number }) | undefined
      if (
        record &&
        !matchesRepositoryRecord(record, { ownerId, repositoryId, id, ownerGeneration })
      )
        return null
      if (!record) return
      const { title, body, state, version } = record
      return { id, title, body, state, version }
    },
    save(record) {
      tx.set(reference, {
        ...record,
        ownerId,
        repositoryId,
        ownerGeneration,
        publication: publication ?? FieldValue.serverTimestamp(),
      })
    },
  }
}

type AnnouncementSource = { ownerId: string; repositoryId: string; ownerGeneration: number }

function publishedAnnouncements(db: Firestore, scope: AnnouncementSource) {
  return db
    .collection('contentAnnouncements')
    .where('repositoryId', '==', scope.repositoryId)
    .where('ownerId', '==', scope.ownerId)
    .where('ownerGeneration', '==', scope.ownerGeneration)
    .where('state', '==', 'published')
    .orderBy('publication', 'desc')
    .orderBy(FieldPath.documentId(), 'desc')
}

function nativeRecords(docs: ReadonlyArray<QueryDocumentSnapshot>, scope: AnnouncementSource) {
  return docs
    .filter((doc) => !doc.get('value') && matchesNativeKey(doc, scope))
    .map((doc) => ({
      ...(doc.data() as Announcement),
      publishedAt: (doc.get('publication') as Timestamp).toMillis(),
    }))
}

/** Read the entire authorized source within the caller's remaining candidate budget.
 * Undefined denotes overflow, not a partial result; count physical candidates before filtering. */
export async function readNativeAnnouncements(
  attempt: TransactionScope,
  scope: AnnouncementSource,
  capacity: number,
) {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  const page = await tx.get(publishedAnnouncements(db, scope).limit(capacity + 1))
  if (page.size > capacity) return
  return { records: nativeRecords(page.docs, scope), scanned: page.size }
}

export async function listNativeAnnouncements(
  attempt: TransactionScope,
  scope: AnnouncementSource,
  cursor?: string,
) {
  const { db, transaction: tx } = firestoreTransaction(attempt)
  // Undefined result means an invalid continuation, never a first-page fallback.
  // A value cursor survives withdrawal of its anchor.
  let query = publishedAnnouncements(db, scope)
  if (cursor !== undefined) {
    const parts = /^(\d{1,12}):(\d{1,9}):([a-f0-9]{64})$/.exec(cursor)
    if (parts) {
      let stamp: Timestamp
      try {
        stamp = new Timestamp(Number(parts[1]), Number(parts[2]))
      } catch {
        return
      }
      query = query.startAfter(stamp, parts[3])
    } else return
  }
  const page = await tx.get(query.limit(26))
  const docs = page.docs.slice(0, 25)
  const last = docs.at(-1)
  const stamp = last?.get('publication') as Timestamp | undefined
  return {
    records: nativeRecords(docs, scope),
    nextCursor:
      page.size > 25 && last && stamp
        ? [stamp.seconds, stamp.nanoseconds, last.id].join(':')
        : null,
  }
}
