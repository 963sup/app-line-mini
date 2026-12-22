import { workflowActions, workflowHttpOutput } from './repository-manual-workflow.schema.ts'

export const enableWorkflowContract = {
  operationId: 'repository.workflow.enable',
  authentication: 'required',
  http: {
    method: 'PUT',
    path: '/api/repos/$owner/$repo/actions/workflows/$workflow_id/enable',
    status: 204,
  },
  input: workflowActions.enable.input,
  output: workflowHttpOutput,
} as const
