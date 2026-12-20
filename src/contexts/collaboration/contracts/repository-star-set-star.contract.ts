import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const setStarContract = {
  operationId: 'repository.star.set',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    repositoryId: resourceFieldSchema,
    starred: v.boolean(),
  }),
  output: v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) }),
} as const
