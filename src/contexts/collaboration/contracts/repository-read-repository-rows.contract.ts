import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import { repositoryProjectionFields } from './repository-projection-fields.schema.ts'

export const readRepositoryRowsContract = {
  operationId: 'repository.repository.rows',
  authentication: 'required',
  input: v.object({ ownerId: resourceFieldSchema }),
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
