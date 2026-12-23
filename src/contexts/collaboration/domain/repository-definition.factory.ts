import { isResourceField } from '../../../core/resource/resource-input.core.ts'
import {
  initialVersionState,
  isUnbornVersionHistory,
} from './repository-version-state.aggregate.ts'
import type { VersionState } from './repository-version-state.aggregate.ts'
import { reachableCommits } from './repository-version-control-commit.entity.ts'
import { isValidBranchName } from './repository-version-control-branch.entity.ts'

export type RepositoryOwner = Readonly<{ id: string; kind: 'User' | 'Organization' }>

function isRepositoryOwnerKind(kind: unknown) {
  return kind === 'User' || kind === 'Organization'
}

export type RepositoryFeatures = Readonly<{
  mergeTitle?: 'PR_TITLE' | 'MERGE_MESSAGE'
  mergeMessage?: 'PR_BODY' | 'PR_TITLE' | 'BLANK'
  externalProposals?: boolean
  downloads?: boolean
  issues?: boolean
  projects?: boolean
  wiki?: boolean
  discussions?: boolean
  forking?: boolean
  updateBranch?: boolean
  mergeCommit?: boolean
  pullRequests?: boolean
}>
export type Repository = Readonly<{
  id: string
  name: string
  features?: RepositoryFeatures
  homepage?: string
  description?: string
  address?: string
  owner: RepositoryOwner
}>

export function validHomepage(value: string) {
  if (typeof value !== 'string' || value.length > 2048 || !URL.canParse(value)) return false
  const url = new URL(value)
  return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password
}
export function repositoryName(value: unknown): string | undefined {
  return isResourceField(value) ? value.trim() : undefined
}

/** A reference to repository identity, not a repository creation command. */
export function repositoryReference(id: string, name: string, owner: RepositoryOwner): Repository {
  if (!isRepositoryOwnerKind(owner.kind)) {
    throw new Error('A repository owner must be a User or an Organization')
  }
  const normalized = repositoryName(name)
  if (!id.trim() || !normalized || !owner.id.trim()) {
    throw new Error('Repository ID, name and owner ID are required')
  }
  return { id, name: normalized, owner: { ...owner } }
}

/** The complete source facts required to establish a repository in one transaction. */
export type RepositoryCreation = Readonly<{
  repository: Repository
  version: VersionState
  initialTemplate?: true
}>

/**
 * All creation origins share the same invariant: one actual default branch with either
 * no commit (new root) or a complete, retained history (fork/template).
 * Also used at the persistence boundary to reject incomplete or mismatched plans.
 */
export function isValidRepositoryCreation({ repository, version }: RepositoryCreation): boolean {
  const branch = version.branches.at(0)
  if (
    (repository.homepage !== undefined && !validHomepage(repository.homepage)) ||
    (repository.description !== undefined &&
      (typeof repository.description !== 'string' || repository.description.length > 512)) ||
    !repository.id.trim() ||
    repositoryName(repository.name) !== repository.name ||
    !repository.owner.id.trim() ||
    !isRepositoryOwnerKind(repository.owner.kind) ||
    version.repositoryId !== repository.id ||
    version.branches.length !== 1 ||
    branch?.repositoryId !== repository.id ||
    branch.name !== version.defaultBranch ||
    !isValidBranchName(branch.name) ||
    !branch.createdBy.trim() ||
    !Number.isSafeInteger(branch.createdAt) ||
    branch.createdAt < 0 ||
    branch.protected ||
    version.pulls.length ||
    version.tags?.length ||
    version.retiredBranches?.length
  )
    return false
  if (branch.headCommitId === null) return isUnbornVersionHistory(version)
  // Only a fork can cross into a company. The transaction verifies its current administrator.
  if (
    repository.owner.kind === 'Organization'
      ? !version.fork || !repository.owner.id.startsWith('organization:')
      : repository.owner.id !== branch.createdBy
  )
    return false
  const commits = new Map(version.commits.map((commit) => [commit.id, commit]))
  if (commits.size !== version.commits.length) return false
  const history = reachableCommits(commits, branch.rootRepositoryId, branch.headCommitId)
  if (!history || history.length !== commits.size) return false
  if (!version.fork)
    return (
      branch.name === 'main' && branch.rootRepositoryId === repository.id && history.length === 1
    )
  const fork = version.fork
  return (
    fork.repositoryId === repository.id &&
    fork.parentRepositoryId !== repository.id &&
    branch.rootRepositoryId !== repository.id &&
    fork.rootRepositoryId === branch.rootRepositoryId &&
    fork.sourceCommitId === branch.headCommitId &&
    fork.createdBy === branch.createdBy &&
    fork.createdAt === branch.createdAt
  )
}

/** Fork and template provide their real history; never provision a second initial branch. */
export function repositoryCreation(
  repository: Repository,
  version: VersionState,
): RepositoryCreation | undefined {
  const creation = { repository, version }
  return isValidRepositoryCreation(creation) ? creation : undefined
}

/** Normal creation establishes main with a null HEAD; it never creates a Commit. */
export function createRepository(
  repository: Repository,
  actorId: string,
  at: number,
): RepositoryCreation {
  const normalized = repositoryReference(repository.id, repository.name, repository.owner)
  const version = initialVersionState(normalized.id, actorId, at)
  const creation =
    version &&
    repositoryCreation(
      {
        ...normalized,
        ...(repository.features && { features: repository.features }),
        ...(repository.homepage !== undefined && { homepage: repository.homepage }),
        ...(repository.description?.trim() && { description: repository.description.trim() }),
      },
      version,
    )
  if (!creation) throw new Error('Invalid repository creation facts')
  return creation
}

/**
 * A repository with retained history cannot be removed. Otherwise each listed source
 * must be empty under its retention condition before preparing any unlink or write.
 */
export function repositoryRetentionChecks(repositoryId: string, history: VersionState | undefined) {
  if (history && (history.repositoryId !== repositoryId || !isUnbornVersionHistory(history))) return
  return [
    { kind: 'run' },
    { kind: 'appointment' },
    { kind: 'calendar-entry' },
    { kind: 'issue' },
    { kind: 'discussion' },
    { kind: 'wiki' },
    { kind: 'agreement' },
    { kind: 'activity' },
    { kind: 'label', deleted: false },
    { kind: 'milestone', states: ['open', 'closed'] },
  ] as const
}
