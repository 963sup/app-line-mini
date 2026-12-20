import * as v from 'valibot'

const shared = {
  subject: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  collection: v.picklist(['Repository', 'Team', 'Enterprise', 'EnterpriseTeam']),
}
const resource = {
  ...shared,
  ownerId: v.pipe(v.string(), v.maxLength(128)),
  id: v.pipe(v.string(), v.regex(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/)),
}
const slug = v.pipe(v.string(), v.maxLength(100))
export const inputs = {
  read: v.object({ action: v.literal('read'), ...resource }),
  change: v.object({
    action: v.literal('change'),
    ...resource,
    slug,
    generation: v.pipe(v.string(), v.nonEmpty(), v.maxLength(256)),
    expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    requestId: v.pipe(v.string(), v.regex(/^[A-Za-z0-9_-]{1,128}$/)),
  }),
  resolve: v.object({
    action: v.literal('resolve'),
    ...shared,
    username: v.pipe(v.string(), v.maxLength(100)),
    slug,
  }),
}
export const schema = v.variant('action', [inputs.read, inputs.change, inputs.resolve])
export type SlugInput = v.InferOutput<typeof schema>
