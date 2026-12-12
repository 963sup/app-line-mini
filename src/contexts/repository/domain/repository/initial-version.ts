import { createBranch, type Branch } from '../branches/branch.ts'
import { createCommit, type Commit } from '../commits/commit.ts'

/** Construct the same empty root history for new repositories and explicit legacy initialization. */
export function initialVersionHistory(
  repositoryId: string,
  authorId: string,
  facts: { id: string; at: number },
  mode: 'automatic' | 'explicit',
) {
  const commit = createCommit(
    {
      id: facts.id,
      repositoryId,
      rootRepositoryId: repositoryId,
      authorId,
      committedAt: facts.at,
      message: mode === 'automatic' ? 'Initial commit' : 'Initialize versioned data',
      snapshot: [],
    },
    null,
  )
  if (!commit) return
  const branch = createBranch(
    {
      repositoryId,
      rootRepositoryId: repositoryId,
      name: 'main',
      createdBy: authorId,
      createdAt: facts.at,
    },
    commit,
  )
  if (!branch) return
  return {
    repositoryId,
    defaultBranch: branch.name,
    branches: [branch],
    commits: [commit],
    pulls: [],
    ...(mode === 'automatic' ? { creationOnly: true as const } : {}),
  }
}

/** Only untouched automatically provisioned structure can be discarded with an empty repository.
 * Explicit initialization and any accepted version command retain history, even after content removal.
 */
export function canDiscardInitialVersionHistory(state: {
  repositoryId: string
  creationOnly?: true
  defaultBranch: string
  branches: readonly Branch[]
  commits: readonly Commit[]
  pulls: readonly unknown[]
  tags?: readonly unknown[]
  retiredBranches?: readonly string[]
  fork?: unknown
}): boolean {
  const [branch] = state.branches
  const [commit] = state.commits
  return (
    state.creationOnly === true &&
    state.defaultBranch === 'main' &&
    state.branches.length === 1 &&
    state.commits.length === 1 &&
    state.pulls.length === 0 &&
    !state.tags?.length &&
    !state.retiredBranches?.length &&
    !state.fork &&
    branch?.name === 'main' &&
    !branch.protected &&
    branch.repositoryId === state.repositoryId &&
    branch.rootRepositoryId === state.repositoryId &&
    branch.headCommitId === commit?.id &&
    commit.repositoryId === state.repositoryId &&
    commit.rootRepositoryId === state.repositoryId &&
    commit.parentId === null &&
    !commit.parentIds?.length &&
    commit.snapshot.length === 0
  )
}
