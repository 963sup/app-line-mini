import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { deployment, text } from './repository-relation.schema.ts'

export const listDeploymentsContract = {
  operationId: 'repository.relation.listDeployments',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/deployments', status: 200 },
  input: v.strictObject({
    ...pagination,
    sha: v.optional(text),
    ref: v.optional(text),
    task: v.optional(text),
    environment: v.optional(text),
  }),
  output: v.union([v.array(deployment), failure]),
} as const
