import * as v from 'valibot'
import {
  commitSchema,
  failure,
  pagination,
  ref,
  resource,
} from './repository-version-resource.schema.ts'

export const listCommitsContract = {
  operationId: 'repository.commit.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/commits', status: 200 },
  input: v.strictObject({ ...resource, ...pagination, sha: v.optional(ref) }),
  output: v.union([v.array(commitSchema), failure]),
} as const
