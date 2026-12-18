import type { Query, Transaction } from 'firebase-admin/firestore'

/** A non-paged read must never present a truncated prefix as the complete answer.
 * Request one sentinel in the same authorized transaction. No unbounded fallback. */
export async function readCompleteView(tx: Transaction, query: Query, capacity = 500) {
  const result = await tx.get(query.limit(capacity + 1))
  if (result.size > capacity) throw new RangeError('Repository view exceeds complete read capacity')
  return result
}
