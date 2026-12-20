import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const setFollowContract = {
  operationId: 'account.profile.setFollow',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    profileId: resourceFieldSchema,
    following: v.boolean(),
  }),
  output: v.object({
    status: v.picklist(['ok', 'invalid', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
