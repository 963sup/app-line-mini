import * as v from 'valibot'

const namedResource = { id: v.string(), title: v.string() }

export const repositoryHit = v.object({
  ...namedResource,
  kind: v.literal('repository'),
  ownerId: v.string(),
})
export const projectHit = v.object({
  ...namedResource,
  kind: v.literal('project'),
  ownerId: v.string(),
  number: v.number(),
})
export const searchHit = v.variant('kind', [
  v.object({ ...namedResource, kind: v.literal('account') }),
  v.object({ ...namedResource, kind: v.literal('organization') }),
  repositoryHit,
  projectHit,
])
