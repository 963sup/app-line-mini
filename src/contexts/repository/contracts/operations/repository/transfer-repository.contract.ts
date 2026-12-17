import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'repository.repository.transfer',
  authentication: 'required',
  input: v.object({
    subject: id,
    repositoryId: id,
    sourceOwnerId: id,
    destinationOwnerId: id,
    requestId: id,
    expectedVersion: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  }),
  output: v.object({
    status: v.picklist(['ok', 'invalid', 'forbidden', 'conflict', 'unauthenticated']),
  }),
} as const
