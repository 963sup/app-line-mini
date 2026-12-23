import * as v from 'valibot'
import { resourceFieldSchema } from './organization-resource-fields.schema.ts'

import { addressBatchLimit } from '../domain/organization-username-address.vo.ts'

const target = v.union([
  v.object({ kind: v.picklist(['User', 'Organization']), id: resourceFieldSchema }),
  v.object({
    kind: v.picklist(['Repository', 'Team']),
    id: resourceFieldSchema,
    ownerId: resourceFieldSchema,
  }),
])
/** Results preserve request order. A null slot discloses no reason or partial address. */
export const listAddressesContract = {
  operationId: 'account.address.list',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    targets: v.pipe(v.array(target), v.minLength(1), v.maxLength(addressBatchLimit)),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      addresses: v.array(
        v.nullable(
          v.object({
            username: v.string(),
            displayName: v.optional(v.string()),
            slug: v.nullable(v.string()),
          }),
        ),
      ),
    }),
    v.object({ status: v.picklist(['unauthenticated', 'forbidden']) }),
  ]),
} as const
