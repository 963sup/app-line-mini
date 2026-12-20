import { workflowActions, workflowCommandSchema } from './repository-manual-workflow.schema.ts'

export const cancelWorkflowContract = {
  operationId: 'repository.actionRun.cancel',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repositories/$ownerId/$repositoryId/actions/runs/$runId/cancel',
    status: 200,
  },
  input: workflowActions.cancel.input,
  output: workflowCommandSchema.output,
} as const
