import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { repositoryProjectionFields } from './repository-projection.ts'

export const contract = {
  operationId: 'repository.repository.rows',
  authentication: 'required',
  input: v.object({ ownerId: id }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      repositories: v.array(
        v.object({
          ...repositoryProjectionFields,
          activity: v.nullable(v.object({ days: v.array(v.number()), starred: v.boolean() })),
        }),
      ),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
