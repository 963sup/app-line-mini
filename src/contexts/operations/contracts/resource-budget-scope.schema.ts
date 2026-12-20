import { resourceSegmentSchema } from '../../../core/resource/resource-input.core.ts'
import * as v from 'valibot'

/** The budget and its disbursements share the same path, generation and quantity constraints. */
export const positiveInteger = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
export const uuid = v.pipe(v.string(), v.uuid())
export const enterpriseId = v.pipe(
  resourceSegmentSchema,
  v.regex(/^enterprise:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i),
)
export const organizationId = v.pipe(resourceSegmentSchema, v.regex(/^organization:.+/))
export const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const budgetScope = {
  enterpriseId,
  organizationId: v.optional(organizationId),
  repositoryId: v.optional(resourceSegmentSchema),
}
// Both generations are observed by the caller, never inferred at first successful execution.
export const budgetGeneration = { affiliationVersion: count, ownerGeneration: count }
