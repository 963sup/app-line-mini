import { issueQueryInput } from './repository-issue-operation-input.schema.ts'
import { issueMutationOutput } from './repository-issue.schema.ts'

export const readIssueContract = {
  operationId: 'repository.issue.detail',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/issues/$issue_number',
    status: 200,
  },
  input: issueQueryInput(true),
  output: issueMutationOutput,
} as const
