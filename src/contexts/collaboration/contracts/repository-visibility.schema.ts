import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

/** Both containers use the same optimistic visibility command and response. */
export const visibilityInput = v.object({
  subject: resourceFieldSchema,
  id: resourceFieldSchema,
  ownerId: resourceFieldSchema,
  version: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(2147483646)),
  visible: v.boolean(),
})
export const visibilityOutput = v.object({
  status: v.picklist(['ok', 'conflict', 'forbidden', 'unauthenticated']),
})
export type VisibilityChange = v.InferOutput<typeof visibilityInput>
