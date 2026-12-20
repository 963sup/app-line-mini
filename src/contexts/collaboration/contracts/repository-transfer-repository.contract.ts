import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const transferRepositoryContract = {
  operationId: 'repository.repository.transfer',
  authentication: 'required',
  input: v.object({
    subject: resourceFieldSchema,
    repositoryId: resourceFieldSchema,
    sourceOwnerId: resourceFieldSchema,
    destinationOwnerId: resourceFieldSchema,
    requestId: resourceFieldSchema,
    expectedVersion: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  }),
  output: v.object({
    status: v.picklist(['ok', 'invalid', 'forbidden', 'conflict', 'unauthenticated']),
  }),
} as const
