import {
  commitParents,
  createCommit,
  isAncestor,
  reachableCommits,
  snapshotEntryKey,
} from './repository-version-control-commit.entity.ts'
import type { Commit, SnapshotEntry } from './repository-version-control-commit.entity.ts'
import type { CommittedBranch } from './repository-version-control-branch.entity.ts'
import { push } from './repository-version-control-push.service.ts'

/** Refuse ambiguous criss-cross merge bases in the minimal resource-level strategy. */
export function findMergeBase(
  commits: ReadonlyMap<string, Commit>,
  base: Commit,
  head: Commit,
): Commit | undefined {
  if (base.rootRepositoryId !== head.rootRepositoryId) return
  const left = reachableCommits(commits, base.rootRepositoryId, base.id)
  const right = reachableCommits(commits, base.rootRepositoryId, head.id)
  if (!left || !right) return
  const rightIds = new Set(right.map((c) => c.id))
  const common = left.filter((c) => rightIds.has(c.id))
  const maximal = common.filter(
    (c) =>
      !common.some(
        (other) => other.id !== c.id && isAncestor(commits, c.rootRepositoryId, c.id, other.id),
      ),
  )
  return maximal.length === 1 ? maximal[0] : undefined
}
function sameSnapshotEntry(a: SnapshotEntry | undefined, b: SnapshotEntry | undefined) {
  if (!a || !b) return a === b
  return (
    a.kind === b.kind &&
    a.resourceId === b.resourceId &&
    (a.kind === 'data' && b.kind === 'data'
      ? (a.format ?? 'text') === (b.format ?? 'text') && a.content === b.content
      : a.revisionId === b.revisionId && a.sourceRepositoryId === b.sourceRepositoryId)
  )
}

/** Three-way merge on logical resource identity, never inventing a text conflict resolution. */
function mergeSnapshots(ancestor: Commit, base: Commit, head: Commit) {
  const maps = [ancestor, base, head].map(
    (c) => new Map(c.snapshot.map((e) => [snapshotEntryKey(e), e])),
  )
  const keys = [...new Set(maps.flatMap((m) => [...m.keys()]))].sort()
  const snapshot: Array<SnapshotEntry> = []
  const conflicts: Array<string> = []
  for (const k of keys) {
    const [a, b, h] = maps.map((m) => m.get(k))
    if (sameSnapshotEntry(b, h)) {
      if (b) snapshot.push(b)
    } else if (sameSnapshotEntry(a, b)) {
      if (h) snapshot.push(h)
    } else if (sameSnapshotEntry(a, h)) {
      if (b) snapshot.push(b)
    } else conflicts.push((b ?? h ?? a)!.resourceId)
  }
  return { snapshot, conflicts }
}
export function previewMerge(commits: ReadonlyMap<string, Commit>, base: Commit, head: Commit) {
  if (base.id === head.id || isAncestor(commits, base.rootRepositoryId, head.id, base.id)) return
  if (isAncestor(commits, base.rootRepositoryId, base.id, head.id))
    return { kind: 'fast-forward' as const, head }
  const ancestor = findMergeBase(commits, base, head)
  if (!ancestor) return
  const merged = mergeSnapshots(ancestor, base, head)
  return { kind: 'merge' as const, ...merged }
}
export function createMergeCommit(
  commits: ReadonlyMap<string, Commit>,
  base: Commit,
  head: Commit,
  input: {
    id: string
    repositoryId: string
    authorId: string
    committedAt: number
    message: string
  },
) {
  const plan = previewMerge(commits, base, head)
  if (!plan || plan.kind !== 'merge' || plan.conflicts.length || commits.has(input.id)) return
  return createCommit(
    { ...input, rootRepositoryId: base.rootRepositoryId, snapshot: plan.snapshot },
    base,
    head,
  )
}

/** Advance either pull endpoint using the same fast-forward/three-way-merge transition. */
export function mergeIntoBranch(
  branch: CommittedBranch,
  target: string,
  commits: ReadonlyMap<string, Commit>,
  merge?: Parameters<typeof createMergeCommit>[3],
) {
  const next = push(branch, branch.headCommitId, target, commits)
  if (next) return { branch: next }
  const base = commits.get(branch.headCommitId),
    head = commits.get(target)
  if (!base || !head || !merge) return
  const commit = createMergeCommit(commits, base, head, merge)
  if (!commit) return
  const advanced = push(
    branch,
    branch.headCommitId,
    commit.id,
    new Map([...commits, [commit.id, commit]]),
  )
  if (advanced) return { branch: advanced, commit }
}

/** Identity consistency includes ordered parents and immutable payload. */
export function sameCommit(a: Commit, b: Commit) {
  return (
    a.id === b.id &&
    a.repositoryId === b.repositoryId &&
    a.rootRepositoryId === b.rootRepositoryId &&
    a.authorId === b.authorId &&
    a.committedAt === b.committedAt &&
    a.message === b.message &&
    JSON.stringify(commitParents(a)) === JSON.stringify(commitParents(b)) &&
    a.snapshot.length === b.snapshot.length &&
    a.snapshot.every((entry) =>
      b.snapshot.some(
        (other) =>
          snapshotEntryKey(entry) === snapshotEntryKey(other) &&
          entry.revisionId === other.revisionId &&
          entry.sourceRepositoryId === other.sourceRepositoryId &&
          sameSnapshotEntry(entry, other),
      ),
    )
  )
}
