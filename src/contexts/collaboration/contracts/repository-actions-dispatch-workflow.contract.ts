import * as v from 'valibot'
import { workflowActions, workflowHttpOutput } from './repository-manual-workflow.schema.ts'

const { branch, expectedHeadCommitId, ...scope } = workflowActions.dispatch.input.entries
const input = v.strictObject({
  ...scope,
  ref: branch,
  inputs: v.strictObject({ expectedHeadCommitId }),
  return_run_details: v.optional(v.boolean(), false),
})
export const dispatchWorkflowContract = {
  operationId: 'repository.workflow.dispatch',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/actions/workflows/$workflow_id/dispatches',
    status: 200,
  },
  input,
  successStatusFor: ({ return_run_details }: v.InferOutput<typeof input>) =>
    return_run_details ? 200 : 204,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      workflow_run_id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(64), v.regex(/^[a-f0-9]{64}$/)),
      run_url: v.pipe(v.string(), v.url()),
      html_url: v.pipe(v.string(), v.url()),
    }),
    workflowHttpOutput.options[1],
  ]),
} as const
