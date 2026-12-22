import * as v from 'valibot'

const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(100), v.regex(/^[^/\\]+$/))
export const collaboratorAddress = { owner: name, repo: name, username: name }
export const accessVersion = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const collaboratorResult = v.union([
  v.object({ status: v.literal('ok') }),
  v.object({
    status: v.picklist([
      'unauthenticated',
      'not-found',
      'forbidden',
      'invalid',
      'last-owner',
      'conflict',
    ]),
    message: v.string(),
  }),
])
