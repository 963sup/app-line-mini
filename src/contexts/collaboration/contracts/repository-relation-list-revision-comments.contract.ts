import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { comment, text } from './repository-relation.schema.ts'

export const listRevisionCommentsContract = {
  operationId: 'repository.relation.listRevisionComments',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/commits/$commit_sha/comments',
    status: 200,
  },
  input: v.strictObject({ ...pagination, commit_sha: text }),
  output: v.union([v.array(comment), failure]),
} as const
