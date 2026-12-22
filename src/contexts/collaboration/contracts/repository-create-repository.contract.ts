import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

export const createRepositoryContract = {
  operationId: 'repository.repository.create',
  authentication: 'required',
  http: { method: 'POST', path: '/api/user/repos', status: 201 },
  input: v.strictObject({
    name: resourceFieldSchema,
    description: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(512))),
    private: v.optional(v.literal(true)),
    visibility: v.optional(v.literal('private')),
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
