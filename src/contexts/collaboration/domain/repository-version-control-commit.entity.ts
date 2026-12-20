import { isValidDataSource } from './repository-version-control-data-document.entity.ts'
import type { DataFormat } from './repository-version-control-data-document.entity.ts'

/** A logical resource key survives forks; the source identifies its immutable content revision. */
export type SnapshotEntry = Readonly<{
  resourceId: string
  sourceRepositoryId: string
  revisionId: string
}> &
  (
    | Readonly<{ kind: 'file' | 'wiki' }>
    | Readonly<{ kind: 'data'; content: string; format?: DataFormat }>
  )

/** An immutable submitted snapshot in one repository lineage, with ordered parent references. */
export type Commit = Readonly<{
  id: string
  repositoryId: string
  rootRepositoryId: string
  parentId: string | null
  parentIds?: ReadonlyArray<string>
  authorId: string
  committedAt: number
  message: string
  snapshot: ReadonlyArray<SnapshotEntry>
}>

/** The application supplies a fresh identity, verified revisions, trusted author and time. */
export type CommitInput = Omit<Commit, 'parentId' | 'parentIds'>

/** Stable logical resource identity within a repository lineage, independent of content revision and source repository. */
export const snapshotEntryKey = (entry: SnapshotEntry) =>
  JSON.stringify([entry.kind, entry.resourceId])

/** Create a candidate fact without mutating the parent; persistence must enforce identity uniqueness. */
export function createCommit(
  input: CommitInput,
  parent: Commit | null,
  mergeParent?: Commit,
): Commit | undefined {
  if (
    ![input.id, input.repositoryId, input.rootRepositoryId, input.authorId].every(
      (id) => id.trim().length > 0,
    ) ||
    (mergeParent !== undefined &&
      (!parent ||
        mergeParent.id === parent.id ||
        mergeParent.id === input.id ||
        mergeParent.rootRepositoryId !== input.rootRepositoryId)) ||
    !Number.isSafeInteger(input.committedAt) ||
    input.committedAt < 0 ||
    (parent
      ? parent.id === input.id || parent.rootRepositoryId !== input.rootRepositoryId
      : input.repositoryId !== input.rootRepositoryId)
  )
    return undefined

  const seen = new Set<string>()
  for (const entry of input.snapshot) {
    if (
      !['file', 'wiki', 'data'].includes(entry.kind) ||
      (entry.kind === 'data' && !isValidDataSource(entry.content, entry.format)) ||
      ![entry.resourceId, entry.sourceRepositoryId, entry.revisionId].every(
        (id) => id.trim().length > 0,
      ) ||
      seen.has(snapshotEntryKey(entry))
    )
      return undefined
    seen.add(snapshotEntryKey(entry))
  }
  return Object.freeze({
    id: input.id,
    repositoryId: input.repositoryId,
    rootRepositoryId: input.rootRepositoryId,
    authorId: input.authorId,
    committedAt: input.committedAt,
    message: input.message,
    parentId: parent?.id ?? null,
    ...(mergeParent && parent ? { parentIds: Object.freeze([parent.id, mergeParent.id]) } : {}),
    snapshot: Object.freeze(input.snapshot.map((entry) => Object.freeze({ ...entry }))),
  })
}

/** Snapshot changes compare logical resources, not the mutable current File or Wiki state. */
export type SnapshotChange =
  | Readonly<{ kind: 'added'; after: SnapshotEntry }>
  | Readonly<{ kind: 'removed'; before: SnapshotEntry }>
  | Readonly<{ kind: 'modified'; before: SnapshotEntry; after: SnapshotEntry }>

/** Return resource-level changes; binary and line-level diffs remain content-source responsibilities. */
export function compareCommits(base: Commit, head: Commit): Array<SnapshotChange> | undefined {
  if (base.rootRepositoryId !== head.rootRepositoryId) return undefined
  const before = new Map(base.snapshot.map((entry) => [snapshotEntryKey(entry), entry]))
  const after = new Map(head.snapshot.map((entry) => [snapshotEntryKey(entry), entry]))
  const changes: Array<SnapshotChange> = []
  for (const id of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    const a = before.get(id)
    const b = after.get(id)
    if (!a && b) changes.push({ kind: 'added', after: b })
    else if (a && !b) changes.push({ kind: 'removed', before: a })
    else if (
      a &&
      b &&
      (a.revisionId !== b.revisionId || a.sourceRepositoryId !== b.sourceRepositoryId)
    )
      changes.push({ kind: 'modified', before: a, after: b })
  }
  return changes
}

/** A merge records ordered parents. A normal commit has at most one parent. */
export function commitParents(commit: Commit): ReadonlyArray<string> {
  return commit.parentIds ?? (commit.parentId ? [commit.parentId] : [])
}

/** Validate all reachable edges before returning topological parent-before-child history. */
export function reachableCommits(
  commits: ReadonlyMap<string, Commit>,
  root: string,
  headId: string,
): Array<Commit> | undefined {
  const active = new Set<string>(),
    seen = new Set<string>(),
    roots = new Set<string>()
  const result: Array<Commit> = []
  function visit(id: string): boolean {
    if (active.has(id)) return false
    if (seen.has(id)) return true
    const commit = commits.get(id)
    if (!commit || commit.id !== id || commit.rootRepositoryId !== root) return false
    const parents = commitParents(commit)
    if (
      parents.length > 2 ||
      new Set(parents).size !== parents.length ||
      (parents[0] ?? null) !== commit.parentId
    )
      return false
    if (!parents.length) {
      if (commit.repositoryId !== root) return false
      roots.add(id)
    }
    active.add(id)
    for (const parent of parents) if (!visit(parent)) return false
    active.delete(id)
    seen.add(id)
    result.push(commit)
    return true
  }
  return visit(headId) && roots.size === 1 ? result : undefined
}

export function isAncestor(
  commits: ReadonlyMap<string, Commit>,
  rootRepositoryId: string,
  ancestorId: string,
  descendantId: string,
): boolean {
  return (
    reachableCommits(commits, rootRepositoryId, descendantId)?.some((c) => c.id === ancestorId) ??
    false
  )
}
