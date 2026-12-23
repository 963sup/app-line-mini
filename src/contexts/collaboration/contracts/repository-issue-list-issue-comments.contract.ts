import { publicResourceId } from './repository-resource-fields.schema.ts'
import { publicUser } from './repository-projection-fields.schema.ts'
import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { issueQueryInput } from './repository-issue-operation-input.schema.ts'

export const commentResource = v.object({
  id: publicResourceId,
  node_id: v.string(),
  user: v.nullable(publicUser),
  body: v.string(),
  url: v.string(),
  issue_url: v.string(),
  html_url: v.string(),
  created_at: v.string(),
  updated_at: v.string(),
})
export const listIssueCommentsContract = {
  operationId: 'repository.issue.listComments',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/issues/$issue_number/comments',
    status: 200,
  },
  input: v.strictObject({
    ...pagination,
    since: v.optional(v.pipe(v.string(), v.isoTimestamp())),
    issue: issueQueryInput(true),
  }),
  output: v.union([v.array(commentResource), failure]),
} as const
