import type {
  DocumentReference,
  DocumentSnapshot,
  Firestore,
  Query,
  QueryDocumentSnapshot,
  ReadOptions,
  Transaction,
} from 'firebase-admin/firestore'

/** Firestore preserves request order and returns an exists=false snapshot for a missing document. */
export async function readSnapshots<
  const TRefs extends readonly [DocumentReference, ...Array<DocumentReference>],
>(reader: Firestore | Transaction, refs: TRefs, options?: ReadOptions) {
  const docs = options ? await reader.getAll(...refs, options) : await reader.getAll(...refs)
  if (docs.length !== refs.length || refs.some((ref, index) => docs[index]?.ref.path !== ref.path))
    throw new Error('Firestore returned mismatched document snapshots')
  return docs as { [K in keyof TRefs]: DocumentSnapshot }
}

/** 完整清單在呼叫端的交易快照內逐頁讀取。呼叫端提供已授權範圍的查詢與所需投影。 */
export async function* queryDocumentPages(tx: Transaction, query: Query) {
  const first = query.limit(40)
  let page = await tx.get(first)
  for (;;) {
    if (page.size) yield page.docs
    const last = page.docs.at(-1)
    if (page.size < 40 || !last) return
    page = await tx.get(first.startAfter(last))
  }
}

export async function queryDocuments(tx: Transaction, query: Query) {
  const documents: Array<QueryDocumentSnapshot> = []
  for await (const page of queryDocumentPages(tx, query)) documents.push(...page)
  return documents
}
