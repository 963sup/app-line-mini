import * as v from 'valibot'
import { commentReactionKinds } from '../domain/repository-comment-reactions.model.ts'

/** Input and output use the same finite reaction vocabulary. */
export const commentReactionKind = v.picklist(commentReactionKinds)
export const commentReactions = v.array(
  v.object({
    kind: commentReactionKind,
    count: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    viewerHasReacted: v.boolean(),
  }),
)
