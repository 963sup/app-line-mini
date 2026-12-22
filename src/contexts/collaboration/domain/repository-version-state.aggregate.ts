import type { DataFormat } from './repository-version-control-data-document.entity.ts'
import type { Branch } from './repository-version-control-branch.entity.ts'
import { createCommit, reachableCommits } from './repository-version-control-commit.entity.ts'
import type { Commit, SnapshotEntry } from './repository-version-control-commit.entity.ts'
import { push } from './repository-version-control-push.service.ts'
import type { Fork } from './repository-version-control-fork.service.ts'
import type { PullRequest } from './repository-review-pull-request.aggregate.ts'
import type { Tag } from './repository-version-control-tag.entity.ts'

/** A repository-local, retained history; copied commits are readable by destination authorization. */
export type VersionState = Readonly<{
  repositoryId: string
  defaultBranch: string
  fork?: Fork
  branches: Array<Branch>
  retiredBranches?: Array<string>
  tags?: Array<Tag>
  commits: Array<Commit>
  pulls: Array<StoredPull>
}>

/** Pins ownership as well as the two HEADs; a transfer invalidates outstanding proposals. */
export type StoredPull = Readonly<{
  collaborationRevision?: number
  request: PullRequest
  baseOwnerId: string
  baseGeneration: number
  headOwnerId: string
  headGeneration: number
}>

/** New root repositories have one named branch and no observed commit. */
export function initialVersionState(
  repositoryId: string,
  actorId: string,
  at: number,
): VersionState | undefined {
  if (!repositoryId.trim() || !actorId.trim() || !Number.isSafeInteger(at) || at < 0) return
  const branch: Branch = {
    repositoryId,
    rootRepositoryId: repositoryId,
    name: 'main',
    headCommitId: null,
    createdBy: actorId,
    createdAt: at,
  }
  return { repositoryId, defaultBranch: branch.name, branches: [branch], commits: [], pulls: [] }
}

type InitialHistoryShape = {
  repositoryId: string
  defaultBranch: string
  branches: ReadonlyArray<Branch>
  commits: ReadonlyArray<Commit>
  pulls: ReadonlyArray<unknown>
  tags?: ReadonlyArray<unknown>
  retiredBranches?: ReadonlyArray<string>
  fork?: unknown
}

function pristineInitialBranch(state: InitialHistoryShape): Branch | undefined {
  const branch = state.branches.at(0)
  if (
    state.defaultBranch === 'main' &&
    state.branches.length === 1 &&
    state.pulls.length === 0 &&
    !state.tags?.length &&
    !state.retiredBranches?.length &&
    !state.fork &&
    branch?.name === 'main' &&
    !branch.protected &&
    branch.repositoryId === state.repositoryId &&
    branch.rootRepositoryId === state.repositoryId
  )
    return branch
}

/** A pristine initial branch is structural, not historical activity. */
export function isUnbornVersionHistory(state: InitialHistoryShape): boolean {
  return state.commits.length === 0 && pristineInitialBranch(state)?.headCommitId === null
}

/** Commit one data change or an explicitly requested empty root through the same transition.
 * Authorization, receipt replay and the atomic write are the caller's responsibility.
 */
export function commitToBranch(
  state: VersionState,
  branchName: string,
  expectedHeadCommitId: string | null,
  change: {
    resourceId: string
    expectedRevisionId?: string
    content: string | null
    format?: DataFormat
  } | null,
  facts: { id: string; authorId: string; at: number; message: string },
):
  | { status: 'ok'; state: VersionState; commitId: string }
  | { status: 'conflict' | 'forbidden' | 'invalid' } {
  const branch = state.branches.find((item) => item.name === branchName)
  if (branch?.protected) return { status: 'forbidden' }
  if (!branch || branch.headCommitId !== expectedHeadCommitId) return { status: 'conflict' }
  if (branch.repositoryId !== state.repositoryId) return { status: 'invalid' }
  const map = new Map(state.commits.map((commit) => [commit.id, commit]))
  if (map.size !== state.commits.length || map.has(facts.id)) return { status: 'invalid' }
  const history =
    branch.headCommitId === null
      ? isUnbornVersionHistory(state)
        ? []
        : undefined
      : reachableCommits(map, branch.rootRepositoryId, branch.headCommitId)
  if (!history || history.some((commit) => commit.snapshot.some((entry) => entry.kind !== 'data')))
    return { status: 'invalid' }
  const parent = history.at(-1) ?? null
  if (!change && parent) return { status: 'conflict' }
  const snapshot: Array<SnapshotEntry> = [...(parent?.snapshot ?? [])]
  if (change) {
    const index = snapshot.findIndex((entry) => entry.resourceId === change.resourceId)
    const previous = index < 0 ? undefined : snapshot.at(index)
    if (
      change.expectedRevisionId !== undefined &&
      previous?.revisionId !== change.expectedRevisionId
    )
      return { status: 'conflict' }
    // Legacy writers editing a structured document must still satisfy its declared shape.
    const previousFormat = previous?.kind === 'data' ? (previous.format ?? 'text') : 'text'
    const format = change.format ?? previousFormat
    if (
      change.content === null
        ? !previous || change.format !== undefined
        : previous?.kind === 'data' &&
          previousFormat === format &&
          previous.content === change.content
    )
      return { status: 'invalid' }
    if (index >= 0) snapshot.splice(index, 1)
    if (change.content !== null)
      snapshot.push({
        kind: 'data',
        resourceId: change.resourceId,
        sourceRepositoryId: state.repositoryId,
        revisionId: facts.id,
        content: change.content,
        ...(format === 'text' ? {} : { format }),
      })
    snapshot.sort((a, b) => a.resourceId.localeCompare(b.resourceId))
  }
  const commit = createCommit(
    {
      id: facts.id,
      repositoryId: state.repositoryId,
      rootRepositoryId: branch.rootRepositoryId,
      authorId: facts.authorId,
      committedAt: facts.at,
      message: facts.message,
      snapshot,
    },
    parent,
  )
  if (!commit) return { status: 'invalid' }
  map.set(commit.id, commit)
  const next = push(branch, expectedHeadCommitId, commit.id, map)
  if (!next) return { status: 'conflict' }
  return {
    status: 'ok',
    commitId: commit.id,
    state: {
      ...state,
      commits: [...state.commits, commit],
      branches: state.branches.map((item) => (item === branch ? next : item)),
    },
  }
}
