import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { addressBatchLimit } from '../../../domain/username/address.ts'

const target = v.union([
  v.object({ kind: v.picklist(['User', 'Organization']), id }),
  v.object({ kind: v.picklist(['Repository', 'Team']), id, ownerId: id }),
])
/** Results preserve request order. A null slot discloses no reason or partial address. */
export const contract = {
  operationId: 'account.address.list',
  authentication: 'required',
  input: v.object({
    subject: id,
    targets: v.pipe(v.array(target), v.minLength(1), v.maxLength(addressBatchLimit)),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      addresses: v.array(
        v.nullable(v.object({ username: v.string(), slug: v.nullable(v.string()) })),
      ),
    }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden']) }),
  ]),
} as const
