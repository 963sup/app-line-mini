import * as v from 'valibot'
import { ownActivityInput } from './workforce-own-activity.schema.ts'

const origin = v.object({
  ownerId: v.string(),
  repositoryId: v.pipe(v.string(), v.uuid()),
  ownerGeneration: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
})
const movementId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))

/** Read-only self lookup; never accepts a target actor or an arbitrary repository. */
export const readOwnActiveContract = {
  operationId: 'repository.activity.readOwnActive',
  authentication: 'required',
  input: ownActivityInput,
  output: v.union([
    v.object({
      status: v.literal('cancel-only'),
      origin,
      movementId,
    }),
    v.object({
      status: v.literal('moving'),
      origin: v.optional(origin),
      movementId,
      ownerId: v.string(),
      repositoryId: v.pipe(v.string(), v.uuid()),
      ownerGeneration: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
    }),
    v.object({
      status: v.picklist(['none', 'unavailable', 'conflict', 'forbidden', 'unauthenticated']),
    }),
    v.object({
      status: v.literal('ok'),
      ownerId: v.pipe(v.string(), v.nonEmpty()),
      repositoryId: v.pipe(v.string(), v.uuid()),
      sessionId: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)),
      ownerGeneration: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
      checkedInAt: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8.64e15)),
    }),
  ]),
} as const
