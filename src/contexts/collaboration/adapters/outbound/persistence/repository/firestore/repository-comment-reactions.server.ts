import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import type { DocumentReference, Transaction } from 'firebase-admin/firestore'
import {
  commentReactionKinds,
  summarizeReactions,
} from '../../../../../contracts/repository-persistence.api.ts'
import type {
  CommentReaction,
  CommentReactionChange,
} from '../../../../../contracts/repository-persistence.api.ts'

/** Apply a relation only after the caller has verified the source comment and authorization in this transaction. */
export async function writeCommentReaction(
  tx: Transaction,
  comment: DocumentReference,
  subject: string,
  command: CommentReactionChange,
) {
  if (!commentReactionKinds.includes(command.reaction)) return false
  const id = stableTupleKey([subject, command.reaction])
  const ref = comment.collection('commentReactions').doc(id)
  const prior = await tx.get(ref)
  const adding = command.action === 'add-reaction'
  if (adding === prior.exists) return true
  if (adding) tx.create(ref, { actorId: subject, kind: command.reaction })
  else tx.delete(ref)
  return true
}

/** Derive counts and viewer membership from the same source read transaction; do not expose other actors. */
export async function readCommentReactions(
  tx: Transaction,
  comment: DocumentReference,
  subject: string,
): Promise<Array<CommentReaction>> {
  const rows = await readCompleteView(tx, comment.collection('commentReactions'))
  return summarizeReactions(
    rows.docs.map((row) => ({ kind: row.get('kind'), actorId: row.get('actorId') })),
    subject,
  )
}
