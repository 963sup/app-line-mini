import { issueCommandInput } from './repository-issue-operation-input.schema.ts'
import { issueMutationOutput } from './repository-issue.schema.ts'

export const commentIssueContract = {
  operationId: 'repository.issue.comment',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repositories/$ownerId/$repositoryId/issues/$issueNumber/comments',
    status: 201,
  },
  input: issueCommandInput('comment'),
  output: issueMutationOutput,
} as const
