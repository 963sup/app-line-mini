import * as v from 'valibot'
import { failure, resource, pagination } from './repository-version-resource.schema.ts'

export const listBranchesContract = {
  operationId: 'repository.branch.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/branches', status: 200 },
  input: v.strictObject({
    ...resource,
    ...pagination,
    protected: v.optional(
      v.pipe(
        v.picklist(['true', 'false']),
        v.transform((value) => value === 'true'),
      ),
    ),
  }),
  output: v.union([
    v.array(
      v.object({
        name: v.string(),
        protected: v.boolean(),
        commit: v.nullable(v.object({ sha: v.string(), url: v.string() })),
      }),
    ),
    failure,
  ]),
} as const
