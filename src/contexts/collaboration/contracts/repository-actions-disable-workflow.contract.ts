import { workflowActions, workflowHttpOutput } from './repository-manual-workflow.schema.ts'

export const disableWorkflowContract = {
  operationId: 'repository.workflow.disable',
  authentication: 'required',
  http: {
    method: 'PUT',
    path: '/api/repos/$owner/$repo/actions/workflows/$workflow_id/disable',
    status: 204,
  },
  input: workflowActions.disable.input,
  output: workflowHttpOutput,
} as const
