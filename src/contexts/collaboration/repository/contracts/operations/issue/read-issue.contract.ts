import { issueQueryInput } from './issue-operation-input.ts'
import { issueListOutput } from './issue-schema.ts'

export const readIssueContract = {
  operationId: 'repository.issue.detail',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/issues/$issueNumber',
    status: 200,
  },
  input: issueQueryInput(true),
  output: issueListOutput,
} as const
