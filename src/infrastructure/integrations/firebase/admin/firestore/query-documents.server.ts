import type { Query, QueryDocumentSnapshot, Transaction } from 'firebase-admin/firestore'

/** 完整清單在呼叫端的交易快照內逐頁讀取。呼叫端提供已授權範圍的查詢與所需投影。 */
export async function* queryDocumentPages(tx: Transaction, query: Query) {
  const first = query.limit(40)
  let page = await tx.get(first)
  for (;;) {
    if (page.size) yield page.docs
    if (page.size < 40) return
    page = await tx.get(first.startAfter(page.docs[page.size - 1]))
  }
}

export async function queryDocuments(tx: Transaction, query: Query) {
  const documents: QueryDocumentSnapshot[] = []
  for await (const page of queryDocumentPages(tx, query)) documents.push(...page)
  return documents
}
