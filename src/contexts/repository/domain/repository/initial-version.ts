import { type Branch, type CommittedBranch } from '../branches/branch.ts'
import { createCommit, type Commit } from '../commits/commit.ts'

/** New root repositories have one named branch and no observed commit. */
export function initialVersionState(repositoryId: string, actorId: string, at: number) {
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
  branches: readonly Branch[]
  commits: readonly Commit[]
  pulls: readonly unknown[]
  tags?: readonly unknown[]
  retiredBranches?: readonly string[]
  fork?: unknown
}

function pristineInitialBranch(state: InitialHistoryShape): Branch | undefined {
  const [branch] = state.branches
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

/** Attach an explicitly accepted root commit without recreating the initial branch. */
export function initialVersionHistory(
  repositoryId: string,
  authorId: string,
  facts: { id: string; at: number },
  first?: { resourceId: string; content: string; message: string },
  initial = initialVersionState(repositoryId, authorId, facts.at)?.branches[0],
) {
  if (
    !initial ||
    initial.headCommitId !== null ||
    initial.repositoryId !== repositoryId ||
    initial.rootRepositoryId !== repositoryId ||
    initial.name !== 'main' ||
    initial.protected
  )
    return
  const commit = createCommit(
    {
      id: facts.id,
      repositoryId,
      rootRepositoryId: repositoryId,
      authorId,
      committedAt: facts.at,
      message: first?.message ?? 'Initialize versioned data',
      snapshot: first
        ? [
            {
              kind: 'data',
              resourceId: first.resourceId,
              sourceRepositoryId: repositoryId,
              revisionId: facts.id,
              content: first.content,
            },
          ]
        : [],
    },
    null,
  )
  if (!commit) return
  const branch: CommittedBranch = { ...initial, headCommitId: commit.id }
  return {
    repositoryId,
    defaultBranch: branch.name,
    branches: [branch],
    commits: [commit],
    pulls: [],
  }
}

/** A pristine unborn branch can be discarded with its empty repository.
 * Historical automatic empty commits are discardable only under their original marker.
 * Explicitly accepted commits remain retained even after content removal.
 */
export function canDiscardInitialVersionHistory(
  state: InitialHistoryShape & { creationOnly?: true },
): boolean {
  const branch = pristineInitialBranch(state)
  if (!branch) return false
  if (branch.headCommitId === null) return state.commits.length === 0
  const [commit] = state.commits
  return (
    state.creationOnly === true &&
    state.commits.length === 1 &&
    branch.headCommitId === commit?.id &&
    commit.repositoryId === state.repositoryId &&
    commit.rootRepositoryId === state.repositoryId &&
    commit.parentId === null &&
    !commit.parentIds?.length &&
    commit.snapshot.length === 0
  )
}
