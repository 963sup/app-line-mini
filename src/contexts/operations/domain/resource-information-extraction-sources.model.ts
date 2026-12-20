import { fixedFileReferenceKey } from './resource-information-asset.model.ts'
import type { FixedFileReference } from './resource-information-asset.model.ts'
/** A temporary selection never owns file bytes. */
export type ExtractionSource = FixedFileReference

/** One shared limit for the selector, RPC and recognition use case. */
export const maxExtractionSources = 3

/** Pinned revisions may repeat a file but never the same file/revision pair. */
export function hasValidExtractionSources(sources: ReadonlyArray<ExtractionSource>): boolean {
  if (!sources.length || sources.length > maxExtractionSources) return false
  return new Set(sources.map(fixedFileReferenceKey)).size === sources.length
}
