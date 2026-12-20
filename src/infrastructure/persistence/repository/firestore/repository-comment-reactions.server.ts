import { readCompleteView } from './repository-read-complete-view.server.ts'
import { stableTupleKey } from '../../firestore/firestore-stable-tuple-key.server.ts'
import type { DocumentReference, Transaction } from 'firebase-admin/firestore'
import { commentReactionKinds } from '../../../../contexts/collaboration/contracts/repository-persistence.api.ts'
import type {
  CommentReaction,
  CommentReactionChange,
} from '../../../../contexts/collaboration/contracts/repository-persistence.api.ts'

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
  const summary = new Map<CommentReactionChange['reaction'], CommentReaction>()
  for (const row of rows.docs) {
    const kind = row.get('kind') as CommentReactionChange['reaction']
    if (!commentReactionKinds.includes(kind)) continue
    const item = summary.get(kind) ?? { kind, count: 0, viewerHasReacted: false }
    item.count++
    item.viewerHasReacted ||= row.get('actorId') === subject
    summary.set(kind, item)
  }
  return commentReactionKinds.flatMap((kind) => (summary.has(kind) ? [summary.get(kind)!] : []))
}
