import type { Commit } from '../commits/commit.ts'

/** A named repository-local pointer into the immutable history shared by its lineage. */
export type Branch = Readonly<{
  repositoryId: string
  rootRepositoryId: string
  name: string
  protected?: boolean
  headCommitId: string
  createdBy: string
  createdAt: number
}>

/** MVP names permit simple ASCII path segments; they are not unrestricted Git ref names. */
export function validBranchName(name: string): boolean {
  return (
    name.length <= 128 && /^[A-Za-z0-9][A-Za-z0-9_-]*(?:\/[A-Za-z0-9][A-Za-z0-9_-]*)*$/.test(name)
  )
}

/** The caller resolves a readable head and reserves the repository-local branch name atomically. */
export function createBranch(
  input: Omit<Branch, 'headCommitId'>,
  head: Commit,
): Branch | undefined {
  if (
    !validBranchName(input.name) ||
    !input.repositoryId.trim() ||
    !input.createdBy.trim() ||
    !Number.isSafeInteger(input.createdAt) ||
    input.createdAt < 0 ||
    head.rootRepositoryId !== input.rootRepositoryId
  )
    return undefined
  return Object.freeze({ ...input, headCommitId: head.id })
}
