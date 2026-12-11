import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { repositoryProjectionFields } from './repository-projection.ts'

export const contract = {
  operationId: 'repository.repository.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/repository/', status: 200 },
  input: v.object({ ownerId: id }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      canCreate: v.boolean(),
      repositories: v.array(v.object(repositoryProjectionFields)),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
