import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { fields, schema } from './gists.input.ts'

const gist = v.object({ ...fields, id: v.string(), revision: v.number(), updatedAt: v.number() })
const output = v.union([
  v.object({ status: v.literal('ok'), owner: v.string(), name: v.string(), gists: v.array(gist) }),
  v.object({ status: v.literal('ok'), id: v.string() }),
  v.object({
    status: v.picklist(['unauthenticated', 'forbidden', 'not-found', 'conflict']),
    message: v.optional(v.string()),
  }),
])

export const contract = {
  operationId: 'account.gists.manage',
  authentication: 'required',
  input: schema,
  output,
} as const satisfies OperationContract
