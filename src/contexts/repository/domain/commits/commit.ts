/** A logical resource key survives forks; the source identifies its immutable content revision. */
export type SnapshotEntry = Readonly<{
  resourceId: string
  sourceRepositoryId: string
  revisionId: string
}> &
  (Readonly<{ kind: 'file' | 'wiki' }> | Readonly<{ kind: 'data'; content: string }>)

/** An immutable submitted snapshot in one repository lineage, with at most one parent in MVP. */
export type Commit = Readonly<{
  id: string
  repositoryId: string
  rootRepositoryId: string
  parentId: string | null
  authorId: string
  committedAt: number
  message: string
  snapshot: readonly SnapshotEntry[]
}>

/** The application supplies a fresh identity, verified revisions, trusted author and time. */
export type CommitInput = Omit<Commit, 'parentId'>

const key = (entry: SnapshotEntry) => JSON.stringify([entry.kind, entry.resourceId])

/** Create a candidate fact without mutating the parent; persistence must enforce identity uniqueness. */
export function createCommit(input: CommitInput, parent: Commit | null): Commit | undefined {
  if (
    ![input.id, input.repositoryId, input.rootRepositoryId, input.authorId].every(
      (id) => id.trim().length > 0,
    ) ||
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
      (entry.kind !== 'file' && entry.kind !== 'wiki' && entry.kind !== 'data') ||
      (entry.kind === 'data' &&
        (typeof entry.content !== 'string' || entry.content.length > 2048)) ||
      ![entry.resourceId, entry.sourceRepositoryId, entry.revisionId].every(
        (id) => id.trim().length > 0,
      ) ||
      seen.has(key(entry))
    )
      return undefined
    seen.add(key(entry))
  }
  return Object.freeze({
    ...input,
    parentId: parent?.id ?? null,
    snapshot: Object.freeze(input.snapshot.map((entry) => Object.freeze({ ...entry }))),
  })
}

/** Snapshot changes compare logical resources, not the mutable current File or Wiki state. */
export type SnapshotChange =
  | Readonly<{ kind: 'added'; after: SnapshotEntry }>
  | Readonly<{ kind: 'removed'; before: SnapshotEntry }>
  | Readonly<{ kind: 'modified'; before: SnapshotEntry; after: SnapshotEntry }>

/** Return resource-level changes; binary and line-level diffs remain content-source responsibilities. */
export function compareCommits(base: Commit, head: Commit): SnapshotChange[] | undefined {
  if (base.rootRepositoryId !== head.rootRepositoryId) return undefined
  const before = new Map(base.snapshot.map((entry) => [key(entry), entry]))
  const after = new Map(head.snapshot.map((entry) => [key(entry), entry]))
  const changes: SnapshotChange[] = []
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

/** Verify a single-parent ancestry path in the resolved, authorized history; missing or cyclic paths fail closed. */
export function isAncestor(
  commits: ReadonlyMap<string, Commit>,
  rootRepositoryId: string,
  ancestorId: string,
  descendantId: string,
): boolean {
  const visited = new Set<string>()
  let found = false
  let id: string | null = descendantId
  while (id !== null) {
    if (visited.has(id)) return false
    visited.add(id)
    const commit = commits.get(id)
    if (!commit || commit.id !== id || commit.rootRepositoryId !== rootRepositoryId) return false
    if (id === ancestorId) found = true
    if (commit.parentId === null) return found && commit.repositoryId === rootRepositoryId
    id = commit.parentId
  }
  return false
}
