import * as v from 'valibot'
import { failure, forkSchema, pagination, resource } from './repository-version-resource.schema.ts'

export const listForksContract = {
  operationId: 'repository.fork.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/forks', status: 200 },
  input: v.strictObject({
    ...resource,
    ...pagination,
    sort: v.optional(v.picklist(['newest', 'oldest', 'stargazers', 'watchers']), 'newest'),
  }),
  output: v.union([v.array(forkSchema), failure]),
} as const

export { orderedForks } from '../domain/repository-version-control-order.policy.ts'
