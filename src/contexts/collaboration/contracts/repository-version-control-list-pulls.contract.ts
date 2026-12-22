import * as v from 'valibot'
import { failure, pullSchema, resource, pagination } from './repository-version-resource.schema.ts'

export const listPullsContract = {
  operationId: 'repository.pullRequest.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/pulls', status: 200 },
  input: v.strictObject({
    ...resource,
    ...pagination,
    state: v.optional(v.picklist(['open', 'closed', 'all']), 'open'),
    base: v.optional(v.string()),
    head: v.optional(v.string()),
    sort: v.optional(v.literal('created')),
    direction: v.optional(v.picklist(['asc', 'desc']), 'desc'),
  }),
  output: v.union([v.array(pullSchema), failure]),
} as const
