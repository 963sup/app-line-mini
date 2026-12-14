import type { Branch } from '../../../../domain/branches/branch.ts'
import type { Commit, SnapshotChange } from '../../../../domain/commits/commit.ts'
import type { Fork } from '../../../../domain/fork/fork.ts'
import type { Tag } from '../../../../domain/tags/tag.ts'
import type { RepositoryMetadata, MetadataIntent } from '../../../../domain/repository/metadata.ts'
import type { ReviewIntent } from '../../../../domain/pull/review.ts'
import type { CollaborationEvent } from '../../../../domain/repository/collaboration-event.ts'
import type { PullRequest } from '../../../../domain/pull/pull-request.ts'

/** Repository ownership and IAM decisions from the same current transaction. */
export type VersionAccess = {
  ownerId: string
  ownerGeneration: number
  archived: boolean
  metadata?: RepositoryMetadata
  canRead: boolean
  canWrite: boolean
  owner: boolean
}

/** A repository-local, retained history; copied commits are readable by destination authorization. */
export type VersionState = {
  repositoryId: string
  defaultBranch: string
  /** Legacy marker on pre-change automatically provisioned roots; never written for new repositories. */
  creationOnly?: true
  fork?: Fork
  branches: Branch[]
  retiredBranches?: string[]
  tags?: Tag[]
  commits: Commit[]
  pulls: StoredPull[]
}

/** Pins ownership as well as the two HEADs; a transfer invalidates outstanding proposals. */
export type StoredPull = {
  collaborationRevision?: number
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
    | (MetadataIntent & { expectedVersion: number })
    | {
        action: 'generate-template'
        name: string
        expectedHeadCommitId: string
        expectedVersion: number
      }
    | { action: 'rename-branch'; branch: string; expectedHeadCommitId: string; name: string }
    | {
        action: 'delete-branch' | 'set-default-branch'
        branch: string
        expectedHeadCommitId: string
      }
    | { action: 'protect-branch'; branch: string; expectedHeadCommitId: string; protected: boolean }
    | { action: 'create-tag'; name: string; commitId: string }
    | { action: 'delete-tag'; name: string; expectedCommitId: string }
    | {
        action: 'sync-fork'
        branch: string
        expectedHeadCommitId: string
        upstreamBranch: string
        expectedUpstreamHeadCommitId: string
      }
    | { action: 'create-branch'; name: string; sourceBranch: string; expectedHeadCommitId: string }
    | {
        action: 'push'
        branch: string
        /** Null requires the unborn initial branch; a non-null value must match the current HEAD. */
        expectedHeadCommitId: string | null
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
        body?: string
        draft?: boolean
      }
    | ({ number: number; expectedRevision: number } & ReviewIntent)
    | {
        action: 'reopen-pull' | 'refresh-pull' | 'update-pull-branch'
        number: number
        expectedRevision: number
        expectedBaseCommitId: string
        expectedHeadCommitId: string
      }
    | { action: 'close-pull' | 'merge-pull'; number: number; expectedRevision?: number }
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
export type PullView = {
  request: PullRequest
  changes: SnapshotChange[]
  mergeable: boolean
  currentBaseCommitId?: string
  currentHeadCommitId?: string
}

/** A bounded page projection, not a second source of mutable version state. */
export type VersionView = {
  status: 'ok'
  observedAt: number
  canWrite: boolean
  canFork: boolean
  canManage: boolean
  metadata: RepositoryMetadata
  defaultBranch: string | null
  tags: Tag[]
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
  event?: CollaborationEvent
  states: VersionState[]
  metadata?: RepositoryMetadata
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
