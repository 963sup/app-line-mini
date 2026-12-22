import * as v from 'valibot'
import {
  changeSchema,
  commitSchema,
  failure,
  pagination,
  ref,
  resource,
} from './repository-version-resource.schema.ts'

export const compareCommitsContract = {
  operationId: 'repository.commit.compare',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/compare/$basehead',
    status: 200,
  },
  input: v.strictObject({ ...resource, ...pagination, basehead: ref }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      commits: v.array(commitSchema),
      total_commits: v.number(),
      files: v.optional(v.array(changeSchema)),
    }),
    failure,
  ]),
} as const
