import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { usernameScope } from './organization-account-selection.schema.ts'

export const changeUsernameContract = {
  operationId: 'account.username.change',
  authentication: 'required',
  input: v.object({
    ...usernameScope,
    username: v.string(),
    requestId: resourceFieldSchema,
    expectedVersion: v.number(),
  }),
  output: v.union([
    v.object({ status: v.literal('ok'), username: v.string(), version: v.number() }),
    v.object({
      status: v.picklist(['invalid', 'conflict', 'inconsistent', 'forbidden', 'unauthenticated']),
    }),
  ]),
} as const
