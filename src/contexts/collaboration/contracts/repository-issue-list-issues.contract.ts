import { issueQueryInput } from './repository-issue-operation-input.schema.ts'
import { issueListOutput } from './repository-issue.schema.ts'

export const listIssuesContract = {
  operationId: 'repository.issue.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repos/$owner/$repo/issues/', status: 200 },
  input: issueQueryInput(false),
  output: issueListOutput,
} as const
