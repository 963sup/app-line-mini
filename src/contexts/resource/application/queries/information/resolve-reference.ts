import { confirmedReference } from '../../../domain/information/reference.ts'
import type { WorkReference } from '../../../domain/information/reference.ts'
import type { ReadRevision } from '../../ports/out/information/information-source.ts'

/** An authorized source lookup is required even for an existing reference. */
export async function resolveReference(ref: WorkReference, read: ReadRevision) {
  const current = await read(ref.assetId, ref.revision)
  return confirmedReference(ref, current)
}
