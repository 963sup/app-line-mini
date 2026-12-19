import { workflowActions, workflowCommandSchema } from './manual-workflow-schema.ts'

export const rerunWorkflowContract = {
  operationId: 'repository.actionRun.rerun',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/repositories/$ownerId/$repositoryId/actions/runs/$runId/rerun',
    status: 200,
  },
  input: workflowActions.rerun.input,
  output: workflowCommandSchema.output,
} as const
