import type { Branch, CommittedBranch } from '../branches/branch.ts'
import { isAncestor } from '../commits/commit.ts'
import type { Commit } from '../commits/commit.ts'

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
