import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFieldSchema as field } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'repository.repository.setVisibility',
  authentication: 'required',
  input: v.object({
    subject: field,
    id: field,
    ownerId: field,
    version: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(2147483646)),
    visible: v.boolean(),
  }),
  output: v.object({ status: v.picklist(['ok', 'conflict', 'forbidden', 'unauthenticated']) }),
} as const satisfies OperationContract
