import { StorageHttpError } from '../../../../infrastructure/integrations/firebase-admin/storage/objects.server.ts'
import { MissingStructuredOutput } from '../../../../infrastructure/integrations/openai/request.server.ts'
import * as v from 'valibot'
import { workItems } from '../../../../contexts/resource/contracts/operations/file/extract-work-items.contract.ts'

/** Flatten wrapped PDF cells before applying the strict single-line preview contract. */
export function parseWorkItems(raw: unknown) {
  const cell = v.pipe(
    v.string(),
    v.transform((text) => text.replace(/[\r\n]+/g, ' ')),
  )
  const table = v.parse(
    v.strictObject({ items: v.array(v.strictObject({ name: cell, unit: cell, quantity: cell })) }),
    raw,
  )
  return v.parse(workItems, table)
}

/** Return only safe recovery codes. Provider responses can contain document text. */
export function extractionFailure(
  stage: 'access' | 'metadata' | 'storage' | 'stream' | 'recognition',
  error: unknown,
) {
  if (error instanceof Error && error.name === 'TimeoutError') return 'timeout'
  if (stage === 'access') return 'access-unavailable'
  if (stage === 'metadata') return 'metadata-unavailable'
  if (stage === 'stream') return 'incomplete-file'
  if (stage === 'storage') {
    if (error instanceof StorageHttpError) {
      if (error.status === 404) return 'not-found'
      if (error.status === 401 || error.status === 403) return 'storage-denied'
    }
    return 'storage'
  }
  if (
    error === 401 ||
    error === 403 ||
    error === 404 ||
    (error instanceof Error && error.message === 'provider-auth')
  )
    return 'provider-auth'
  if (error === 429) return 'rate-limit'
  if (error === 400 || error === 413 || error === 422) return 'pdf-rejected'
  if (v.isValiError(error)) {
    if (error.issues.some((i) => i.type === 'max_length' && Array.isArray(i.input)))
      return 'too-many-items'
    return 'invalid-output'
  }
  if (error instanceof SyntaxError || error instanceof MissingStructuredOutput)
    return 'invalid-output'
  return 'provider-unavailable'
}
