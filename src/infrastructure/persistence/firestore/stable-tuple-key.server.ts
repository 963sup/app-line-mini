import { createHash } from 'node:crypto'

/** Persisted compatibility encoding: hash the ordered JSON tuple as UTF-8.
 * Callers own namespace, components, normalization and uniqueness; this does not
 * establish authorization or idempotency. Never change this encoding in-place.
 */
export function stableTupleKey(parts: ReadonlyArray<string | number | null>) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
}
