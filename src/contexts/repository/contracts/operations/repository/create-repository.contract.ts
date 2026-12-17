import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'repository.repository.create',
  authentication: 'required',
  http: { method: 'POST', path: '/api/repository/', status: 200 },
  input: v.object({ ownerId: id, name: id, requestId: v.optional(v.pipe(v.string(), v.uuid())) }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      repository: v.object({ id: v.string(), name: v.string() }),
    }),
    v.object({ status: v.picklist(['invalid', 'forbidden', 'conflict', 'unauthenticated']) }),
  ]),
} as const
