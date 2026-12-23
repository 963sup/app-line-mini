import { workflowActions, workflowHttpOutput } from './repository-manual-workflow.schema.ts'

export const rerunWorkflowContract = {
  operationId: 'repository.actionRun.rerun',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/actions/runs/$run_id/rerun',
    status: 201,
  },
  input: workflowActions.rerun.input,
  emptySuccessObject: true,
  output: workflowHttpOutput,
} as const
