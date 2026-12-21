import * as v from 'valibot'
import { commentReactions } from './repository-comment-reaction.schema.ts'

/** A bounded read projection of actual prior revisions, not reconstructed history. */
const commentHistory = v.array(
  v.object({
    version: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    body: v.string(),
    replacedAt: v.number(),
    replacedBy: v.string(),
  }),
)

/** Actual recorded comment metadata shared by Issue and Discussion projections. */
export const commentMetadata = {
  createdAt: v.optional(v.number()),
  version: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
  deleted: v.optional(v.boolean()),
  reactions: v.optional(commentReactions),
  history: v.optional(commentHistory),
  moderated: v.optional(v.boolean()),
  deletedBy: v.optional(v.string()),
}
