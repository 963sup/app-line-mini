import * as v from 'valibot'

/** A bounded read projection of actual prior revisions, not reconstructed history. */
export const commentHistory = v.array(
  v.object({
    version: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
    body: v.string(),
    replacedAt: v.number(),
    replacedBy: v.string(),
  }),
)
