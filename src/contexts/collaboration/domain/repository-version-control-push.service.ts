import type { Branch, CommittedBranch } from './repository-version-control-branch.entity.ts'
import { isAncestor } from './repository-version-control-commit.entity.ts'
import type { Commit } from './repository-version-control-commit.entity.ts'

/** Move HEAD to a real root from null, or fast-forward from its current commit. */
export function push(
  branch: Branch,
  expectedHeadCommitId: string | null,
  targetCommitId: string,
  commits: ReadonlyMap<string, Commit>,
): CommittedBranch | undefined {
  if (
    branch.headCommitId !== expectedHeadCommitId ||
    !(expectedHeadCommitId === null
      ? commits.size === 1 &&
        branch.repositoryId === branch.rootRepositoryId &&
        isAncestor(commits, branch.rootRepositoryId, targetCommitId, targetCommitId)
      : isAncestor(commits, branch.rootRepositoryId, expectedHeadCommitId, targetCommitId))
  )
    return undefined

  // Application must recheck the same HEAD, authorization and snapshot references in its write transaction.
  return Object.freeze({ ...branch, headCommitId: targetCommitId })
}
