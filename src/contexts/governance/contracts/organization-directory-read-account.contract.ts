import * as v from 'valibot'
import { isAccountId } from './organization-account-selection.schema.ts'

export const readAccountContract = {
  operationId: 'account.directory.read',
  authentication: 'required',
  http: { method: 'POST', path: '/api/account/read-account', status: 200 },
  input: v.pipe(
    v.unknown(),
    v.check((value) => !Array.isArray(value)),
    v.object({ accountId: v.exactOptional(v.custom<string>(isAccountId)) }),
  ),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      account: v.object({ id: v.string(), createdAt: v.string() }),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
} as const
