import type { Branch, CommittedBranch } from '../branches/branch.ts'
import { isAncestor, type Commit } from '../commits/commit.ts'

/** Propose a fast-forward pointer update; no force, rewind or divergent overwrite is supported. */
export function push(
  branch: Branch,
  expectedHeadCommitId: string,
  targetCommitId: string,
  commits: ReadonlyMap<string, Commit>,
): CommittedBranch | undefined {
  if (
    branch.headCommitId !== expectedHeadCommitId ||
    !isAncestor(commits, branch.rootRepositoryId, expectedHeadCommitId, targetCommitId)
  )
    return undefined

  // Application must recheck the same HEAD, authorization and snapshot references in its write transaction.
  return Object.freeze({ ...branch, headCommitId: targetCommitId })
}
