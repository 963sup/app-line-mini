import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { comment, date } from './repository-relation.schema.ts'

export const listCommitCommentsContract = {
  operationId: 'repository.relation.listCommitComments',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/comments', status: 200 },
  input: v.strictObject({
    ...pagination,
    sort: v.optional(v.picklist(['created', 'updated'])),
    direction: v.optional(v.picklist(['asc', 'desc'])),
    since: date,
  }),
  output: v.union([v.array(comment), failure]),
} as const
