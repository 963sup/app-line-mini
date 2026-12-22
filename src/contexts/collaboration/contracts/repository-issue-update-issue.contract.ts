import * as v from 'valibot'
import { assignmentInput, issueCommandInput } from './repository-issue-operation-input.schema.ts'
import { issueMutationOutput } from './repository-issue.schema.ts'

const actions = {
  classify: { operationId: 'repository.issue.classify', input: issueCommandInput('classify') },
  assign: { operationId: 'repository.issue.assign', input: assignmentInput },
  close: { operationId: 'repository.issue.close', input: issueCommandInput('close') },
  reopen: { operationId: 'repository.issue.reopen', input: issueCommandInput('reopen') },
  edit: { operationId: 'repository.issue.edit', input: issueCommandInput('edit') },
}

export const updateIssueContract = {
  authentication: 'required',
  http: {
    method: 'PATCH',
    path: '/api/repos/$owner/$repo/issues/$issue_number',
    status: 200,
  },
  actions,
  input: v.union([
    actions.classify.input,
    actions.assign.input,
    actions.close.input,
    actions.reopen.input,
    actions.edit.input,
  ]),
  output: issueMutationOutput,
} as const
