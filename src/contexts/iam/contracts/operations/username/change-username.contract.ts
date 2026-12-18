import * as v from 'valibot'
import { resourceFieldSchema } from '../../../../../core/resource/input.ts'
import { usernameTarget } from '../../account-selection.ts'

export const changeUsernameContract = {
  operationId: 'account.username.change',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    target: v.pipe(
      v.object({ kind: v.picklist(['User', 'Organization']), id: resourceFieldSchema }),
      v.check((value) => !!usernameTarget(value)),
    ),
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
