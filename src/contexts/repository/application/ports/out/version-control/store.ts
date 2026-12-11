import type { Branch } from '../../../../domain/branches/branch.ts'
import type { Commit, SnapshotChange } from '../../../../domain/commits/commit.ts'
import type { Fork } from '../../../../domain/fork/fork.ts'
import type { PullRequest } from '../../../../domain/pull/pull-request.ts'

/** Repository ownership and IAM decisions from the same current transaction. */
export type VersionAccess = {
  ownerId: string
  ownerGeneration: number
  archived: boolean
  canRead: boolean
  canWrite: boolean
  owner: boolean
}

/** A repository-local, retained history; copied commits are readable by destination authorization. */
export type VersionState = {
  repositoryId: string
  defaultBranch: string
  fork?: Fork
  branches: Branch[]
  commits: Commit[]
  pulls: StoredPull[]
}

/** Pins ownership as well as the two HEADs; a transfer invalidates outstanding proposals. */
export type StoredPull = {
  request: PullRequest
  baseOwnerId: string
  baseGeneration: number
  headOwnerId: string
  headGeneration: number
}

/** Named operation inputs are validated before entering the application. */
export type VersionScope = { subject: string; ownerId: string; repositoryId: string }
export type VersionCommand = VersionScope & { requestId: string } & (
    | { action: 'initialize' }
    | { action: 'create-branch'; name: string; sourceBranch: string; expectedHeadCommitId: string }
    | {
        action: 'push'
        branch: string
        expectedHeadCommitId: string
        message: string
        resourceId: string
        content: string | null
      }
    | { action: 'fork'; branch: string; expectedHeadCommitId: string; name: string }
    | {
        action: 'create-pull'
        baseBranch: string
        expectedBaseCommitId: string
        headRepositoryId: string
        headOwnerId: string
        headBranch: string
        expectedHeadCommitId: string
        title: string
      }
    | { action: 'close-pull' | 'merge-pull'; number: number }
  )
export type VersionFailure = {
  status: 'not-found' | 'forbidden' | 'conflict' | 'invalid' | 'limit' | 'unauthenticated'
}
export type VersionSuccess = {
  status: 'ok'
  commitId?: string
  repositoryId?: string
  number?: number
}
export type VersionResult = VersionSuccess | VersionFailure

/** The durable receipt is tied to actor, repository, request and ownership generation. */
export type VersionReceipt = {
  fingerprint: string
  ownerId: string
  ownerGeneration: number
  result: VersionSuccess
}
export type VersionForkSummary = {
  repositoryId: string
  ownerId: string
  name: string
  createdAt: number
  updatedAt: number
}
export type PullView = { request: PullRequest; changes: SnapshotChange[]; mergeable: boolean }

/** A bounded page projection, not a second source of mutable version state. */
export type VersionView = {
  status: 'ok'
  observedAt: number
  canWrite: boolean
  canFork: boolean
  defaultBranch: string | null
  branches: Branch[]
  commits: Commit[]
  pulls: PullView[]
  forks: VersionForkSummary[]
  upstream?: { repositoryId: string; ownerId: string }
}

export type VersionReader = {
  access(repositoryId: string, subject: string): Promise<VersionAccess | undefined>
  state(repositoryId: string): Promise<VersionState | undefined>
  forks(repositoryId: string, subject: string): Promise<VersionForkSummary[]>
}

/** Specific atomic write plan; adapters may not commit a partial plan. */
export type VersionWrite = {
  states: VersionState[]
  receipt: VersionReceipt
  newRepository?: { id: string; ownerId: string; name: string }
}
export type VersionTransaction = VersionReader & {
  receipt(): Promise<VersionReceipt | undefined>
  save(plan: VersionWrite): Promise<boolean>
}

/** The adapter supplies the existing native Firestore transaction, not an additional unit of work. */
export type VersionStore = {
  read<T>(work: (reader: VersionReader) => Promise<T>): Promise<T>
  write<T>(work: (transaction: VersionTransaction) => Promise<T>): Promise<T>
}
