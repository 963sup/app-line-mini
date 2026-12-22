import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { hook } from './repository-relation.schema.ts'

export const listHooksContract = {
  operationId: 'repository.relation.listHooks',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/hooks', status: 200 },
  input: v.strictObject({ ...pagination }),
  output: v.union([v.array(hook), failure]),
} as const
