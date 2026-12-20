import { workflowActions, workflowCommandSchema } from './repository-manual-workflow.schema.ts'

export const dispatchWorkflowContract = {
  operationId: 'repository.workflow.dispatch',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/dispatches',
    status: 200,
  },
  input: workflowActions.dispatch.input,
  output: workflowCommandSchema.output,
} as const
