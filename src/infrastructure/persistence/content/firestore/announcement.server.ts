import { ownerGenerationPage } from '../../firestore/owner-generation-page.server.ts'
import { createHash } from 'node:crypto'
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
  const key = createHash('sha256')
    .update(JSON.stringify([ownerId, repositoryId, id]))
    .digest('hex')
  const reference = db.collection('contentAnnouncements').doc(key)
  return {
    async read() {
      const record = (await tx.get(reference)).data() as
        (Announcement & { ownerGeneration: number }) | undefined
      if (record && record.ownerGeneration !== ownerGeneration) return null
      return record
    },
    save(record) {
      tx.set(reference, { ...record, ownerId, repositoryId, ownerGeneration })
    },
  }
}

export async function listNativeAnnouncements(
  db: Firestore,
  tx: Transaction,
  scope: { ownerId: string; repositoryId: string; ownerGeneration: number },
  cursor?: string,
) {
  const page = await ownerGenerationPage(
    tx,
    db.collection('contentAnnouncements'),
    scope,
    cursor,
    (doc) => ({
      ...(doc.data() as Announcement & { value?: unknown }),
      publishedAt: doc.createTime.toMillis(),
    }),
  )
  return {
    records: page.records.filter((row) => !row.value),
    nextCursor: page.nextCursor,
  }
}
