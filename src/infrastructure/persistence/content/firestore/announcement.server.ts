import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { FieldPath, FieldValue, Timestamp } from 'firebase-admin/firestore'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  Announcement,
  AnnouncementStore,
} from '../../../../contexts/content/contracts/persistence.ts'

export function announcementStore(
  db: Firestore,
  tx: Transaction,
  { ownerId, repositoryId, id }: { ownerId: string; repositoryId: string; id: string },
  ownerGeneration: number,
): AnnouncementStore {
  const key = stableTupleKey([ownerId, repositoryId, id])
  const reference = db.collection('contentAnnouncements').doc(key)
  // Keep Firestore metadata out of versioned command responses.
  let publication: Timestamp | undefined
  return {
    async read() {
      const snapshot = await tx.get(reference)
      publication = snapshot.get('publication') ?? snapshot.createTime
      const record = snapshot.data() as (Announcement & { ownerGeneration: number }) | undefined
      if (record && record.ownerGeneration !== ownerGeneration) return null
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

export async function listNativeAnnouncements(
  db: Firestore,
  tx: Transaction,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
) {
  // A value cursor survives withdrawal of its anchor. A legacy key can still
  // resolve to the original creation instant within this authorized scope.
  const collection = db.collection('contentAnnouncements')
  let query = collection
    .where('repositoryId', '==', scope.repositoryId)
    .where('ownerId', '==', scope.ownerId)
    .where('ownerGeneration', '==', scope.ownerGeneration)
    .where('state', '==', 'published')
    .orderBy('publication', 'desc')
    .orderBy(FieldPath.documentId(), 'desc')
  if (cursor) {
    const parts = /^(\d{1,12}):(\d{1,9}):([a-f0-9]{64})$/.exec(cursor)
    if (parts && Number(parts[1]) <= 253402300799)
      query = query.startAfter(new Timestamp(Number(parts[1]), Number(parts[2])), parts[3])
    else if (/^[a-f0-9]{64}$/.test(cursor)) {
      const anchor = await tx.get(collection.doc(cursor))
      if (
        anchor.get('ownerId') === scope.ownerId &&
        anchor.get('repositoryId') === scope.repositoryId &&
        anchor.get('ownerGeneration') === scope.ownerGeneration &&
        anchor.createTime
      )
        query = query.startAfter(anchor.get('publication') ?? anchor.createTime, cursor)
    }
  }
  const page = await tx.get(query.limit(26))
  const docs = page.docs.slice(0, 25)
  const last = docs.at(-1)
  const stamp = last?.get('publication') as Timestamp | undefined
  return {
    records: docs
      .filter((doc) => !doc.get('value'))
      .map((doc) => ({
        ...(doc.data() as Announcement),
        publishedAt: (doc.get('publication') as Timestamp).toMillis(),
      })),
    nextCursor:
      page.size > 25 && last && stamp
        ? [stamp.seconds, stamp.nanoseconds, last.id].join(':')
        : null,
  }
}
