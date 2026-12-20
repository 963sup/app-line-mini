import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'

const repositoryId = v.pipe(v.string(), v.uuid())
const target = v.strictObject({ ownerId: resourceFieldSchema, repositoryId })
const text = v.string()
const period = v.object({ start: text, end: text, weather: text, min: text, max: text, rain: text })

/** Resolve the source forecast or distance to another readable repository. No client-supplied coordinates. */
export const readLocationContract = {
  operationId: 'repository.location.read',
  authentication: 'required',
  input: v.strictObject({
    subject: resourceFieldSchema,
    ownerId: resourceFieldSchema,
    repositoryId,
    destination: v.optional(target),
  }),
  output: v.union([
    v.object({ status: v.literal('forecast'), county: text, periods: v.array(period) }),
    v.object({
      status: v.literal('distance'),
      km: v.pipe(v.number(), v.finite(), v.minValue(0)),
      map: v.optional(text),
    }),
    v.object({
      status: v.picklist([
        'forbidden',
        'unauthenticated',
        'not-found',
        'invalid',
        'unlocated',
        'unavailable',
      ]),
    }),
  ]),
} as const satisfies OperationContract
export type LocationRequest = v.InferOutput<typeof readLocationContract.input>
