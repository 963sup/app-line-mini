import { maxExtractionSources, validExtractionSources } from './resource-public.api.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const source = v.strictObject({ fileId: digest, revisionId: digest })
const field = v.pipe(v.string(), v.trim(), v.maxLength(512), v.regex(/^[^\r\n]*$/))
/** Only these literal fields may become preview rows. */
export const workItems = v.strictObject({
  items: v.pipe(
    v.array(
      v.strictObject({
        name: v.pipe(field, v.nonEmpty()),
        unit: field,
        quantity: field,
      }),
    ),
    v.maxLength(200),
  ),
})

/** Resolve immutable versions within one authorized repository. */
export const extractWorkItemsContract = {
  operationId: 'content.file.extractWorkItems',
  authentication: 'required',
  input: v.strictObject({
    subject: resourceFieldSchema,
    ownerId: resourceFieldSchema,
    repositoryId: v.pipe(v.string(), v.uuid()),
    sources: v.pipe(
      v.array(source),
      v.check((rows) => validExtractionSources(rows)),
    ),
  }),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      groups: v.pipe(
        v.array(v.object({ source, ...workItems.entries })),
        v.minLength(1),
        v.maxLength(maxExtractionSources),
      ),
    }),
    v.object({
      status: v.picklist([
        'unauthenticated',
        'forbidden',
        'invalid',
        'not-found',
        'storage',
        'storage-denied',
        'metadata-unavailable',
        'incomplete-file',
        'timeout',
        'provider-auth',
        'rate-limit',
        'pdf-rejected',
        'provider-unavailable',
        'invalid-output',
        'too-many-items',
        'access-unavailable',
      ]),
      sourceIndex: v.optional(
        v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(maxExtractionSources - 1)),
      ),
    }),
  ]),
} as const
