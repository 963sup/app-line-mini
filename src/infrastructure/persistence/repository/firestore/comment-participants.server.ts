import type { CollectionReference, Transaction } from 'firebase-admin/firestore'

/** The source verifies repository ownership and withdrawal before scanning its comments.
 * Continue from the last scanned document even if no author qualifies on this page.
 * Legacy comments without a collaboration revision use the event time alone. */
export async function readCommentParticipantPage(
  transaction: Transaction,
  comments: CollectionReference,
  occurredAt: number,
  revision: number,
  after?: string,
) {
  const pageSize = 20
  const query = comments.orderBy('__name__').limit(pageSize)
  const page = await transaction.get(after ? query.startAfter(after) : query)
  const recipients: Array<string> = []
  for (const doc of page.docs) {
    const createdAt = doc.get('createdAt')
    const commentRevision = doc.get('collaborationRevision')
    const authorId = doc.get('authorId')
    if (
      typeof createdAt === 'number' &&
      createdAt <= occurredAt &&
      (commentRevision === undefined || commentRevision < revision) &&
      typeof authorId === 'string'
    )
      recipients.push(authorId)
  }
  return {
    recipients,
    ...(page.size === pageSize ? { next: page.docs.at(-1)!.id } : {}),
  }
}
