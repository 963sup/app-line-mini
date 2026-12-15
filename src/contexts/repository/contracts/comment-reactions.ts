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
export type CommentReaction = {
  kind: CommentReactionKind
  count: number
  viewerHasReacted: boolean
}
