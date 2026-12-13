import { createBranch, type Branch } from '../branches/branch.ts'
import { createCommit, type Commit } from '../commits/commit.ts'

/** Initialize a root from an explicit version command, never from container creation. */
export function initialVersionHistory(
  repositoryId: string,
  authorId: string,
  facts: { id: string; at: number },
  first?: { resourceId: string; content: string; message: string },
) {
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
