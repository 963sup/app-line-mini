import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { globalResource, resourcePageInput } from '../../all-resources.ts'

export const contract = {
  operationId: 'explore.resources.listGlobal',
  authentication: 'required',
  input: resourcePageInput,
  output: v.union([
    v.object({
      status: v.literal('ok'),
      items: v.array(globalResource),
      readStartedAt: v.number(),
      owners: v.array(v.string()),
      repositories: v.array(v.string()),
      nextCursor: v.nullable(v.string()),
      coverage: v.picklist(['complete', 'continuing', 'unavailable']),
    }),
    v.object({ status: v.picklist(['invalid', 'forbidden', 'unauthenticated']) }),
  ]),
} as const satisfies OperationContract
