import { pagination } from './repository-version-resource.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import { repositoryProjectionFields } from './repository-projection.schema.ts'

export const listRepositoriesContract = {
  operationId: 'repository.repository.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/users/$username/repos', status: 200 },
  input: v.object({
    ownerId: resourceFieldSchema,
    ...pagination,
    sort: v.optional(v.literal('full_name'), 'full_name'),
    direction: v.optional(v.picklist(['asc', 'desc']), 'asc'),
  }),
  rpcOutput: v.union([
    v.object({
      status: v.literal('ok'),
      canCreate: v.boolean(),
      repositories: v.array(v.object(repositoryProjectionFields)),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
  output: v.union([
    v.array(v.object(repositoryProjectionFields)),
    v.object({
      status: v.picklist(['forbidden', 'not-found', 'unauthenticated']),
      message: v.string(),
    }),
  ]),
} as const
