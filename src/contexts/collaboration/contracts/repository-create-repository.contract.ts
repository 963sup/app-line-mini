import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const createRepositoryContract = {
  operationId: 'repository.repository.create',
  authentication: 'required',
  http: { method: 'POST', path: '/api/user/repos', status: 201 },
  input: v.strictObject({
    name: resourceFieldSchema,
    requestId: v.optional(v.pipe(v.string(), v.uuid())),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      repository: v.object({ id: v.string(), name: v.string() }),
    }),
    v.object({
      message: v.string(),
      status: v.picklist(['not-found', 'invalid', 'forbidden', 'conflict', 'unauthenticated']),
    }),
  ]),
} as const
