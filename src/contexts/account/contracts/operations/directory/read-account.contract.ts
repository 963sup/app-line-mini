import * as v from 'valibot'
import { isAccountId } from '../../account-selection.ts'

export const contract = {
  operationId: 'account.directory.read',
  authentication: 'required',
  http: { method: 'POST', path: '/api/account/read-account', status: 200 },
  input: v.object({ accountId: v.optional(v.custom<string>(isAccountId)) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      account: v.object({ id: v.string(), createdAt: v.string() }),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
} as const
