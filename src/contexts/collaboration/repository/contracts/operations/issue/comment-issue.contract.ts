import { issueCommandInput } from './issue-operation-input.ts'
import { issueMutationOutput } from './issue-schema.ts'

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
