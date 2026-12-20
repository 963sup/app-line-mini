import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const setVisibilityContract = {
  operationId: 'repository.repository.setVisibility',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    id: resourceFieldSchema,
    ownerId: resourceFieldSchema,
    version: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(2147483646)),
    visible: v.boolean(),
  }),
  output: v.object({ status: v.picklist(['ok', 'conflict', 'forbidden', 'unauthenticated']) }),
} as const satisfies OperationContract
