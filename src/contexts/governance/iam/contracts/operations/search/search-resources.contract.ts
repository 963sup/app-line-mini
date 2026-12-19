import * as v from 'valibot'
import type { OperationContract } from '../../../../../../core/operation/contract.ts'
import { resourceFieldSchema } from '../../../../../../core/resource/input.ts'
import { searchTermLimit } from '../../index.ts'
import { searchHit } from '../../resource-hit.ts'

export const searchResourcesContract = {
  operationId: 'explore.resources.search',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    term: v.pipe(resourceFieldSchema, v.trim(), v.maxLength(searchTermLimit)),
    ownerId: v.optional(resourceFieldSchema),
    profilesOnly: v.optional(v.boolean()),
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), hits: v.array(searchHit) }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden']) }),
  ]),
} as const satisfies OperationContract
