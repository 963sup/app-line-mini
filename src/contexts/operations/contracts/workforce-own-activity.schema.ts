import * as v from 'valibot'

/** Actor-only queries accept an empty object. An empty array also has no enumerable keys. */
export const ownActivityInput = v.pipe(
  v.unknown(),
  v.check((value) => !Array.isArray(value)),
  v.strictObject({}),
)
