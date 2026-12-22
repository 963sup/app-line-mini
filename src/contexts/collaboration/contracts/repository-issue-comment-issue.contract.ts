import { issueCommandInput } from './repository-issue-operation-input.schema.ts'
import { issueMutationOutput } from './repository-issue.schema.ts'

export const commentIssueContract = {
  operationId: 'repository.issue.comment',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/issues/$issueNumber/comments',
    status: 201,
  },
  input: issueCommandInput('comment'),
  output: issueMutationOutput,
} as const
