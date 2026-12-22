import * as v from 'valibot'
import { failure, pagination } from './repository-version-resource.schema.ts'
import { issueQueryInput } from './repository-issue-operation-input.schema.ts'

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
  output: v.union([
    v.array(
      v.object({
        id: v.string(),
        body: v.string(),
        issue_url: v.string(),
        html_url: v.string(),
        created_at: v.nullable(v.string()),
        updated_at: v.nullable(v.string()),
      }),
    ),
    failure,
  ]),
} as const
