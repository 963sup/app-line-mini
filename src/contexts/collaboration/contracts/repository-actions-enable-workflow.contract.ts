import { workflowActions, workflowCommandSchema } from './repository-manual-workflow.schema.ts'

export const enableWorkflowContract = {
  operationId: 'repository.workflow.enable',
  authentication: 'required',
  http: {
    method: 'PUT',
    path: '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/enable',
    status: 200,
  },
  input: workflowActions.enable.input,
  output: workflowCommandSchema.output,
} as const
