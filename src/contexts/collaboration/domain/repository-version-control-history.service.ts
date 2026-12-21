import { hasBranchHead } from './repository-version-control-branch.entity.ts'
import type { VersionState } from './repository-version-state.aggregate.ts'
import type { Commit } from './repository-version-control-commit.entity.ts'
import { reachableCommits } from './repository-version-control-commit.entity.ts'
import { sameCommit } from './repository-version-control-merge.service.ts'

type BranchDirectory = Pick<VersionState, 'branches'>
/** Resolve the first local branch with this name. */
export function branchOf(state: BranchDirectory | undefined, name: string) {
  return state?.branches.find((branch) => branch.name === name)
}

/** A transition requiring a committed branch uses the currently observed HEAD. */
export function branchAt(state: BranchDirectory | undefined, name: string, expectedHead: string) {
  const branch = branchOf(state, name)
  if (hasBranchHead(branch) && branch.headCommitId === expectedHead) return branch
}

/** Resolve a complete ancestry chain from the repository-local retained history. */
export function historyOf(state: VersionState, headId: string): Array<Commit> | undefined {
  const map = new Map(state.commits.map((commit) => [commit.id, commit]))
  const head = map.get(headId)
  return head && map.size === state.commits.length
    ? reachableCommits(map, head.rootRepositoryId, headId)
    : undefined
}

/** Existing copied commits must be identical; otherwise the identity is invalid. */
export function combineHistory(
  base: Array<Commit>,
  incoming: Array<Commit>,
): Array<Commit> | undefined {
  const map = new Map(base.map((commit) => [commit.id, commit]))
  for (const commit of incoming) {
    const existing = map.get(commit.id)
    if (existing && !sameCommit(existing, commit)) return
    map.set(commit.id, existing ?? commit)
  }
  return [...map.values()]
}

/** An independent copy must retain complete data-only ancestry and preserve commit identity. */
export function importHistory(target: VersionState, source: VersionState, headId: string) {
  const incoming = historyOf(source, headId)
  if (!incoming || !hasOnlyDataEntries(incoming)) return 'invalid'
  return combineHistory(target.commits, incoming) ?? 'conflict'
}

/** Only a retained, explicitly versioned data document can enter this first deployed slice. */
export function hasOnlyDataEntries(commits: ReadonlyArray<Commit>): boolean {
  return commits.every((commit) => commit.snapshot.every((entry) => entry.kind === 'data'))
}
