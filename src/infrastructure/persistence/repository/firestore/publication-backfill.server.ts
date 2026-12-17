import { FieldPath, Timestamp } from 'firebase-admin/firestore'
import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore'

/** Offline cutover only. Never touch LINE envelopes or overwrite a concurrent version.
 * A failed precondition aborts this batch. Re-running skips completed batches.
 */
export async function backfillPublications(db: Firestore, write: boolean) {
  const source = db
    .collection('contentAnnouncements')
    .orderBy(FieldPath.documentId())
    .select('state', 'publication')
    .limit(200)
  let cursor: QueryDocumentSnapshot | undefined
  let missing = 0,
    scanned = 0
  do {
    const page = await (cursor ? source.startAfter(cursor) : source).get()
    const batch = db.batch()
    let changes = 0
    for (const doc of page.docs) {
      if (!['published', 'withdrawn'].includes(doc.get('state'))) continue
      scanned++
      if (doc.get('publication') instanceof Timestamp) continue
      missing++
      if (write) {
        batch.update(doc.ref, { publication: doc.createTime }, { lastUpdateTime: doc.updateTime })
        changes++
      }
    }
    if (changes) await batch.commit()
    cursor = page.size === 200 ? page.docs.at(-1) : undefined
  } while (cursor)
  return { scanned, missing, updated: write ? missing : 0 }
}
