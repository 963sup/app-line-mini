import { workflowActions, workflowHttpOutput } from './repository-manual-workflow.schema.ts'

export const cancelWorkflowContract = {
  operationId: 'repository.actionRun.cancel',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/actions/runs/$run_id/cancel',
    status: 202,
  },
  input: workflowActions.cancel.input,
  emptySuccessObject: true,
  output: workflowHttpOutput,
} as const
