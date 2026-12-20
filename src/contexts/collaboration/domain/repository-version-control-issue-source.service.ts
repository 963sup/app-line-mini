import { readBlockDocument } from './repository-version-control-blocks.vo.ts'
import type { VersionState } from './repository-version-state.aggregate.ts'

/** Immutable provenance, scoped by the destination repository. */
export type BlockSource = { branch: string; commitId: string; documentId: string; blockId: string }

/** Undefined rejects stale or unavailable sources. An unlabelled text position is valid. */
export function resolveBlockText(state: VersionState, source: BlockSource) {
  if (
    !state.branches.some(
      (branch) =>
        branch.repositoryId === state.repositoryId &&
        branch.name === source.branch &&
        branch.headCommitId === source.commitId,
    )
  )
    return
  const entry = state.commits
    .find((commit) => commit.id === source.commitId)
    ?.snapshot.find((item) => item.kind === 'data' && item.resourceId === source.documentId)
  if (entry?.kind !== 'data' || entry.format !== 'blocks') return
  const document = readBlockDocument(entry.content)
  const row = document?.rows.find((item) => item.id === source.blockId)
  if (!document || typeof row?.value !== 'string' || !row.value.trim()) return
  return { text: row.value, row, documentLabels: document.labelIds }
}

/** Use the same pinned position for creation and advisory reads. */
export function resolveBlockIssue(state: VersionState, source: BlockSource) {
  const resolved = resolveBlockText(state, source)
  if (!resolved) return
  const { row, documentLabels } = resolved
  const labelIds = [...new Set([...documentLabels, ...(row.labelIds ?? [])])]
  const copyOrigin = row.copyOrigin
  return {
    labelIds,
    copyOrigin: copyOrigin && labelIds.includes(copyOrigin.labelId) ? copyOrigin : undefined,
  }
}
