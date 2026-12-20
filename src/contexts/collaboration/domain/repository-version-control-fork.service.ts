import { createBranch } from './repository-version-control-branch.entity.ts'
import type { Branch, CommittedBranch } from './repository-version-control-branch.entity.ts'
import type { Commit } from './repository-version-control-commit.entity.ts'

/** Provenance of a separately owned repository, not a second copy of its live business state. */
export type Fork = Readonly<{
  repositoryId: string
  parentRepositoryId: string
  rootRepositoryId: string
  sourceCommitId: string
  createdBy: string
  createdAt: number
}>

/** Prepare lineage and its initial branch; ownership, copy permission and retained revision access are caller concerns. */
export function createFork(
  input: Pick<Fork, 'repositoryId' | 'createdBy' | 'createdAt'>,
  source: Branch,
  sourceHead: Commit,
): { fork: Fork; branch: CommittedBranch } | undefined {
  if (
    input.repositoryId === source.repositoryId ||
    input.repositoryId === source.rootRepositoryId ||
    source.headCommitId !== sourceHead.id ||
    source.rootRepositoryId !== sourceHead.rootRepositoryId
  )
    return undefined

  const branch = createBranch(
    {
      ...input,
      rootRepositoryId: source.rootRepositoryId,
      name: source.name,
    },
    sourceHead,
  )
  if (!branch) return undefined
  const fork = Object.freeze({
    ...input,
    parentRepositoryId: source.repositoryId,
    rootRepositoryId: source.rootRepositoryId,
    sourceCommitId: sourceHead.id,
  })
  return { fork, branch }
}
