import { workflowActions, workflowCommandSchema } from './manual-workflow-schema.ts'

export const contract = {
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
