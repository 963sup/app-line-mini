import * as v from 'valibot'
import { resourceFieldSchema } from '../../../../../core/resource/input.ts'
import { usernameTarget } from '../../account-selection.ts'

export const readUsernameContract = {
  operationId: 'account.username.read',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    target: v.pipe(
      v.object({ kind: v.picklist(['User', 'Organization']), id: resourceFieldSchema }),
      v.check((value) => !!usernameTarget(value)),
    ),
  }),
  output: v.union([
    v.object({ status: v.literal('current'), username: v.string(), version: v.number() }),
    v.object({ status: v.literal('unassigned'), version: v.literal(0) }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated']) }),
  ]),
} as const
