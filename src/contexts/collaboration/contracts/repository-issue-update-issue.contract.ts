import * as v from 'valibot'
import { issueCommandInput } from './repository-issue-operation-input.schema.ts'
import { issueMutationOutput } from './repository-issue.schema.ts'

const actions = {
  assign: { operationId: 'repository.issue.assign', input: issueCommandInput('assign') },
  close: { operationId: 'repository.issue.close', input: issueCommandInput('close') },
  reopen: { operationId: 'repository.issue.reopen', input: issueCommandInput('reopen') },
  edit: { operationId: 'repository.issue.edit', input: issueCommandInput('edit') },
}

export const updateIssueContract = {
  authentication: 'required',
  http: {
    method: 'PATCH',
    path: '/api/repositories/$ownerId/$repositoryId/issues/$issueNumber',
    status: 200,
  },
  actions,
  input: v.union([
    actions.assign.input,
    actions.close.input,
    actions.reopen.input,
    actions.edit.input,
  ]),
  output: issueMutationOutput,
} as const
