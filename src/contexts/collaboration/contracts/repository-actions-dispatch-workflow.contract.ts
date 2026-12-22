import { workflowActions, workflowHttpOutput } from './repository-manual-workflow.schema.ts'

export const dispatchWorkflowContract = {
  operationId: 'repository.workflow.dispatch',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repos/$owner/$repo/actions/workflows/$workflow_id/dispatches',
    status: 200,
  },
  input: workflowActions.dispatch.input,
  output: workflowHttpOutput,
} as const
