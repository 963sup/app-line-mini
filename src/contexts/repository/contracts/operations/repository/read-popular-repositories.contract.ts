import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'repository.repository.popular',
  authentication: 'required',
  input: v.object({ ownerId: id }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      repositories: v.array(
        v.object({ id: v.string(), name: v.string(), count: v.nullable(v.number()) }),
      ),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
