import { issueCommandInput } from './repository-issue-operation-input.schema.ts'
import * as v from 'valibot'
import { failure } from './repository-version-resource.schema.ts'
import { commentResource } from './repository-issue-list-issue-comments.contract.ts'

export const commentIssueContract = {
  operationId: 'repository.issue.comment',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/issues/$issue_number/comments',
    status: 201,
  },
  input: issueCommandInput('comment'),
  output: v.union([v.object({ ...commentResource.entries, status: v.literal('ok') }), failure]),
} as const
