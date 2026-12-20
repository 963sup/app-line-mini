import type { Commit } from './repository-version-control-commit.entity.ts'

/** A named repository-local branch; null HEAD is reserved for the initial branch before its first commit. */
export type Branch = Readonly<{
  repositoryId: string
  rootRepositoryId: string
  name: string
  protected?: boolean
  headCommitId: string | null
  createdBy: string
  createdAt: number
}>

/** A branch with an actual retained commit reference. */
export type CommittedBranch = Branch & Readonly<{ readonly headCommitId: string }>

/** Narrow a branch for operations requiring an existing commit. */
export function hasBranchHead(branch: Branch | undefined): branch is CommittedBranch {
  return typeof branch?.headCommitId === 'string'
}

/** MVP names permit simple ASCII path segments; they are not unrestricted Git ref names. */
export function isValidBranchName(name: string): boolean {
  return (
    name.length <= 128 && /^[A-Za-z0-9][A-Za-z0-9_-]*(?:\/[A-Za-z0-9][A-Za-z0-9_-]*)*$/.test(name)
  )
}

/** The caller resolves a readable head and reserves the repository-local branch name atomically. */
export function createBranch(
  input: Omit<Branch, 'headCommitId'>,
  head: Commit,
): CommittedBranch | undefined {
  if (
    !isValidBranchName(input.name) ||
    !input.repositoryId.trim() ||
    !input.createdBy.trim() ||
    !Number.isSafeInteger(input.createdAt) ||
    input.createdAt < 0 ||
    head.rootRepositoryId !== input.rootRepositoryId
  )
    return undefined
  return Object.freeze({ ...input, headCommitId: head.id })
}
