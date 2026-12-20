/** GitHub-style comment reaction vocabulary. A reaction is a relation, not a comment revision. */
export const commentReactionKinds = [
  '+1',
  '-1',
  'laugh',
  'hooray',
  'confused',
  'heart',
  'rocket',
  'eyes',
] as const
export type CommentReactionKind = (typeof commentReactionKinds)[number]

export type CommentReactionChange =
  | { action: 'add-reaction'; commentId: string; reaction: CommentReactionKind }
  | { action: 'remove-reaction'; commentId: string; reaction: CommentReactionKind }

/** Counts and current viewer membership only; no list of other actors is exposed. */
export type CommentReaction = Readonly<{
  kind: CommentReactionKind
  count: number
  viewerHasReacted: boolean
}>

/** Build a viewer-specific summary without exposing actor identities. */
export function summarizeReactions(
  rows: Iterable<{ kind: CommentReactionKind; actorId: unknown }>,
  subject: string,
) {
  const summary = new Map<CommentReactionKind, CommentReaction>()
  for (const { kind, actorId } of rows) {
    if (!commentReactionKinds.includes(kind)) continue
    const prior = summary.get(kind)
    summary.set(kind, {
      kind,
      count: (prior?.count ?? 0) + 1,
      viewerHasReacted: prior?.viewerHasReacted === true || actorId === subject,
    })
  }
  return commentReactionKinds.flatMap((kind) => summary.get(kind) ?? [])
}
