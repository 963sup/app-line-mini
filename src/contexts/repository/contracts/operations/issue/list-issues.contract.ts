import { issueQueryInput } from './issue-operation-input.ts'
import { issueListOutput } from './issue-schema.ts'

export const listIssuesContract = {
  operationId: 'repository.issue.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repositories/$ownerId/$repositoryId/issues/', status: 200 },
  input: issueQueryInput(false),
  output: issueListOutput,
} as const
