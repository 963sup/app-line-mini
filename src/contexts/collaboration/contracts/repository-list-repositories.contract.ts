import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { repositoryProjectionFields } from './repository-projection.schema.ts'

export const listRepositoriesContract = {
  operationId: 'repository.repository.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/users/$username/repos', status: 200 },
  input: v.object({ ownerId: resourceFieldSchema }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      canCreate: v.boolean(),
      repositories: v.array(v.object(repositoryProjectionFields)),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
