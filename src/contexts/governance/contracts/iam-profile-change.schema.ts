import * as v from 'valibot'

export const failure = v.object({
  message: v.string(),
  status: v.picklist(['invalid', 'forbidden', 'conflict', 'not-found', 'unauthenticated']),
})
