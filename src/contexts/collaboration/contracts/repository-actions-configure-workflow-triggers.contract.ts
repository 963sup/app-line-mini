import { workflowActions, workflowCommandSchema } from './repository-manual-workflow.schema.ts'
/** Explicit owner grant for the fixed workflow's supported automatic triggers. */
export const configureWorkflowTriggersContract = {
  operationId: 'repository.workflow.configureTriggers',
  authentication: 'required',
  input: workflowActions.configureTriggers.input,
  output: workflowCommandSchema.output,
} as const
