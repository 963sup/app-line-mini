/** A temporary selection never owns file bytes. */
export type ExtractionSource = { fileId: string; revisionId: string }

/** One shared limit for the selector, RPC and recognition use case. */
export const maxExtractionSources = 3

/** Pinned revisions may repeat a file but never the same file/revision pair. */
export function validExtractionSources(sources: ReadonlyArray<ExtractionSource>): boolean {
  if (!sources.length || sources.length > maxExtractionSources) return false
  return new Set(sources.map((s) => s.fileId + ':' + s.revisionId)).size === sources.length
}
