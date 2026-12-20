import { workflowActions, workflowCommandSchema } from './repository-manual-workflow.schema.ts'

export const disableWorkflowContract = {
  operationId: 'repository.workflow.disable',
  authentication: 'required',
  http: {
    method: 'PUT',
    path: '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory/disable',
    status: 200,
  },
  input: workflowActions.disable.input,
  output: workflowCommandSchema.output,
} as const
