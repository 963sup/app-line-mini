import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'repository.star.set',
  authentication: 'required',
  input: v.object({ subject: id, repositoryId: id, starred: v.boolean() }),
  output: v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) }),
} as const
