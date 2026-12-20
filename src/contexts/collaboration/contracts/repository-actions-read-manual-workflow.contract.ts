import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const readManualWorkflowContract = {
  operationId: 'repository.workflow.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/actions/workflows/snapshot-inventory',
    status: 200,
  },
  input: v.strictObject({
    subject: v.optional(resourceFieldSchema),
    ownerId: resourceFieldSchema,
    repositoryId: v.pipe(v.string(), v.uuid()),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      enabled: v.boolean(),
      triggers: v.optional(
        v.object({
          version: v.number(),
          daily: v.boolean(),
          issueClosed: v.boolean(),
          nextAt: v.nullable(v.number()),
        }),
      ),
      canManage: v.boolean(),
      canRun: v.boolean(),
    }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated']) }),
  ]),
} as const
