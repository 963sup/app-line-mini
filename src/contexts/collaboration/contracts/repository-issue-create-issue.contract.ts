import { issueCommandInput } from './repository-issue-operation-input.schema.ts'
import { issueMutationOutput } from './repository-issue.schema.ts'

export const createIssueContract = {
  operationId: 'repository.issue.create',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repositories/$ownerId/$repositoryId/issues/', status: 201 },
  input: issueCommandInput('create'),
  output: issueMutationOutput,
} as const
