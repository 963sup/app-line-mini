import * as v from 'valibot'

export const failure = v.object({
  message: v.string(),
  status: v.picklist(['invalid', 'forbidden', 'conflict', 'not-found', 'unauthenticated']),
})
export const changeOutput = v.union([v.object({ status: v.literal('ok') }), failure])
