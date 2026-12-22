import * as v from 'valibot'
import { failure, pagination, pullSchema, resource } from './repository-version-resource.schema.ts'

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
    sort: v.optional(v.picklist(['created', 'updated', 'popularity', 'long-running'])),
    direction: v.optional(v.picklist(['asc', 'desc'])),
  }),
  output: v.union([v.array(pullSchema), failure]),
} as const

export { orderedPulls } from '../domain/repository-version-control-order.policy.ts'
