import { FieldPath } from 'firebase-admin/firestore'
import type { Query, Transaction } from 'firebase-admin/firestore'

/** Page an already authorized document set by its stable physical key.
 * Continuation describes scanned source rows, not the caller's filtered projection.
 */
export async function documentIdPage(tx: Transaction, source: Query, cursor?: string) {
  const size = 25
  const ordered = source.orderBy(FieldPath.documentId())
  const page = await tx.get((cursor ? ordered.startAfter(cursor) : ordered).limit(size + 1))
  const documents = page.docs.slice(0, size)
  return { documents, nextCursor: page.size > size ? documents.at(-1)!.id : null }
}
