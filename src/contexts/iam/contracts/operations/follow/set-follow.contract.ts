import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { resourceFieldSchema as field } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'account.profile.setFollow',
  authentication: 'required',
  input: v.object({ subject: field, profileId: field, following: v.boolean() }),
  output: v.object({
    status: v.picklist(['ok', 'invalid', 'not-found', 'forbidden', 'unauthenticated']),
  }),
} as const satisfies OperationContract
