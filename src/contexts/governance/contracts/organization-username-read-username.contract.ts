import * as v from 'valibot'
import { usernameScope } from './organization-account-selection.schema.ts'

export const readUsernameContract = {
  operationId: 'account.username.read',
  authentication: 'required',
  input: v.object(usernameScope),
  output: v.union([
    v.object({ status: v.literal('current'), username: v.string(), version: v.number() }),
    v.object({ status: v.literal('unassigned'), version: v.literal(0) }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated', 'inconsistent']) }),
  ]),
} as const
