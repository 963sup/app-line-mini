import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { schema } from './sponsors.input.ts'

const account = v.object({
  id: v.string(),
  name: v.string(),
  kind: v.picklist(['User', 'Organization']),
  profile: v.optional(v.object({ url: v.string(), description: v.string() })),
})
const output = v.union([
  v.object({
    status: v.literal('ok'),
    owned: v.array(account),
    published: v.array(account),
    saved: v.array(account),
  }),
  v.object({ status: v.literal('ok') }),
  v.object({
    status: v.picklist(['unauthenticated', 'forbidden', 'not-found', 'conflict']),
    message: v.optional(v.string()),
  }),
])

export const contract = {
  operationId: 'account.sponsors.manage',
  authentication: 'required',
  input: schema,
  output,
} as const satisfies OperationContract
