import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import {
  isResourceField,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'

const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)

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
