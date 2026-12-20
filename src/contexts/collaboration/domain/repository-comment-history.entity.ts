/** Bounded previous text revisions of a live repository comment. The timestamp records replacement, not its original creation. */
export type CommentRevision = Readonly<{
  version: number
  body: string
  replacedAt: number
  replacedBy: string
}>

/** Retain at most 20 preceding texts (well within the Firestore document size limit at the existing 8192-character bound). */
export function retainCommentHistory(
  previous: ReadonlyArray<CommentRevision>,
  current: { version: number; body: string },
  actorId: string,
  occurredAt: number,
  deleted: boolean,
): Array<CommentRevision> {
  if (deleted) return []
  return [...previous, { ...current, replacedBy: actorId, replacedAt: occurredAt }].slice(-20)
}
