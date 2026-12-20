import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { globalResource, resourcePageInput } from './iam-all-resources.schema.ts'

export const listGlobalResourcesContract = {
  operationId: 'explore.resources.listGlobal',
  authentication: 'required',
  input: resourcePageInput,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      items: v.array(globalResource),
      nextCursor: v.nullable(v.string()),
      coverage: v.picklist(['complete', 'continuing', 'unavailable']),
    }),
    v.object({ status: v.picklist(['invalid', 'forbidden', 'unauthenticated']) }),
  ]),
} as const satisfies OperationContract
