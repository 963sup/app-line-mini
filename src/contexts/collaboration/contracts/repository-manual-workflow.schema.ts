import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import { isValidBranchName } from '../domain/repository-version-control-branch.entity.ts'

const scope = {
  subject: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  repositoryId: v.pipe(v.string(), v.uuid()),
  requestId: v.pipe(v.string(), v.uuid()),
}
const attempt = {
  runId: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)),
  expectedAttempt: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
}
export const workflowActions = {
  dispatch: {
    operationId: 'repository.workflow.dispatch',
    input: v.strictObject({
      ...scope,
      action: v.literal('dispatch'),
      branch: v.pipe(v.string(), v.check(isValidBranchName)),
      expectedHeadCommitId: resourceFieldSchema,
    }),
  },
  enable: {
    operationId: 'repository.workflow.enable',
    input: v.strictObject({ ...scope, action: v.literal('enable') }),
  },
  disable: {
    operationId: 'repository.workflow.disable',
    input: v.strictObject({ ...scope, action: v.literal('disable') }),
  },
  configureTriggers: {
    operationId: 'repository.workflow.configureTriggers',
    input: v.strictObject({
      ...scope,
      action: v.literal('configureTriggers'),
      expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      daily: v.boolean(),
      issueClosed: v.boolean(),
    }),
  },
  cancel: {
    operationId: 'repository.actionRun.cancel',
    input: v.strictObject({ ...scope, action: v.literal('cancel'), ...attempt }),
  },
  rerun: {
    operationId: 'repository.actionRun.rerun',
    input: v.strictObject({
      ...scope,
      action: v.literal('rerun'),
      ...attempt,
      enable_debug_logging: v.optional(v.boolean()),
      failed_only: v.optional(v.boolean()),
    }),
  },
}
export const workflowCommandSchema = {
  authentication: 'required',
  actions: workflowActions,
  input: v.variant('action', [
    workflowActions.dispatch.input,
    workflowActions.enable.input,
    workflowActions.disable.input,
    workflowActions.configureTriggers.input,
    workflowActions.cancel.input,
    workflowActions.rerun.input,
  ]),
  output: v.union([
    v.object({ status: v.literal('ok'), runId: v.optional(resourceFieldSchema) }),
    v.object({
      status: v.picklist([
        'forbidden',
        'not-found',
        'conflict',
        'invalid',
        'limit',
        'unauthenticated',
      ]),
    }),
  ]),
} as const

export const workflowHttpOutput = v.union([
  workflowCommandSchema.output.options[0],
  v.object({ ...workflowCommandSchema.output.options[1].entries, message: v.string() }),
])
