import type { VersionState } from './repository-version-state.aggregate.ts'
import { inlineVersionUnits } from './repository-version-control-data-document.entity.ts'

/** Preserve the metadata budget while counting distinct long sources once for storage.
 * Bound expanded reads separately because all snapshots are returned to the client. */
function fitsHistory(state: VersionState) {
  const encoder = new TextEncoder()
  const sizes = new Map<string, number>()
  let distinct = 0,
    expanded = 0
  const metadata = JSON.stringify(state, (key, value: unknown) => {
    if (key !== 'content' || typeof value !== 'string' || value.length <= inlineVersionUnits)
      return value
    let bytes = sizes.get(value)
    if (bytes === undefined) {
      bytes = encoder.encode(JSON.stringify(value)).length
      distinct += bytes
      sizes.set(value, bytes)
    }
    expanded += bytes
    return null
  })
  return (
    distinct <= 4 * 1024 * 1024 &&
    expanded <= 16 * 1024 * 1024 &&
    encoder.encode(metadata).length <= 350_000
  )
}

/** No silent pruning, including on fork and merge. */
export function withinVersionLimits(state: VersionState): boolean {
  return (
    state.branches.length <= 12 &&
    state.commits.length <= 64 &&
    state.pulls.length <= 32 &&
    (state.tags?.length ?? 0) <= 64 &&
    (state.retiredBranches?.length ?? 0) <= 64 &&
    state.commits.every((commit) => commit.snapshot.length <= 12) &&
    fitsHistory(state)
  )
}
