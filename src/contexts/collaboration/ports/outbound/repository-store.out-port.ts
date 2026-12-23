import type { DataFormat } from '../../domain/repository-version-control-data-document.entity.ts'
import type { VersionState } from '../../domain/repository-version-state.aggregate.ts'
import type {
  RepositoryCreation,
  RepositoryFeatures,
} from '../../domain/repository-definition.factory.ts'
import type { Branch } from '../../domain/repository-version-control-branch.entity.ts'
import type {
  Commit,
  SnapshotChange,
} from '../../domain/repository-version-control-commit.entity.ts'
import type { Tag } from '../../domain/repository-version-control-tag.entity.ts'
import type { MetadataIntent, RepositoryMetadata } from '../../domain/repository-metadata.vo.ts'
import type { ReviewIntent } from '../../domain/repository-review.policy.ts'
import type { CollaborationEvent } from '../../domain/repository-collaboration-event.event.ts'
import type { PullRequest } from '../../domain/repository-review-pull-request.aggregate.ts'

/** Repository ownership and IAM decisions from the same current transaction. */
export type VersionAccess = {
  collaborator?: boolean
  features?: RepositoryFeatures
  ownerId: string
  ownerGeneration: number
  archived: boolean
  metadata?: RepositoryMetadata
  canRead: boolean
  canWrite: boolean
  owner: boolean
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
        /** Omit on deletion. Omission preserves the prior format or starts a text document. */
        format?: DataFormat
        sha?: string
        content: string | null
      }
    | {
        action: 'fork'
        destinationOrganizationId?: string
        defaultBranchOnly?: true
        branch: string
        expectedHeadCommitId: string
        name: string
      }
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
        maintainerCanModify?: boolean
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
type VersionForkSummary = {
  private?: boolean
  description?: string | null
  stars?: number
  repositoryId: string
  ownerId: string
  name: string
  createdAt: number
  updatedAt: number
}
export type PullView = {
  headOwnerId: string
  commitCount: number
  request: PullRequest
  changes: Array<SnapshotChange>
  mergeable: boolean
  currentBaseCommitId?: string
  currentHeadCommitId?: string
}

/** A bounded page projection, not a second source of mutable version state. */
export type VersionView = {
  status: 'ok'
  observedAt: number
  canWrite: boolean
  canDownload: boolean
  canFork: boolean
  canManage: boolean
  metadata: RepositoryMetadata
  defaultBranch: string | null
  tags: Array<Tag>
  branches: Array<Branch>
  commits: Array<Commit>
  pulls: Array<PullView>
  forks: Array<VersionForkSummary>
  upstream?: { repositoryId: string; ownerId: string }
}

export type VersionReader = {
  access: (repositoryId: string, subject: string) => Promise<VersionAccess | undefined>
  state: (repositoryId: string) => Promise<VersionState | undefined>
  forks: (
    repositoryId: string,
    subject: string,
    mode?: 'all' | 'ranked' | 'preview',
  ) => Promise<Array<VersionForkSummary>>
}

/** Specific atomic write plan; adapters may not commit a partial plan. */
type VersionWrite = {
  allocatedNumber?: number
  event?: CollaborationEvent
  states: Array<VersionState>
  metadata?: RepositoryMetadata
  receipt: VersionReceipt
  newRepository?: RepositoryCreation
  destinationVersion?: number
}
type VersionTransaction = VersionReader & {
  forkOwnerVersion?: (organizationId: string) => Promise<number | undefined>
  lastWorkNumber: () => Promise<unknown>
  receipt: () => Promise<VersionReceipt | undefined>
  save: (plan: VersionWrite) => Promise<boolean>
}

/** The adapter supplies the existing native Firestore transaction, not an additional unit of work. */
export type VersionStore = {
  read: <T>(work: (reader: VersionReader) => Promise<T>) => Promise<T>
  write: <T>(work: (transaction: VersionTransaction) => Promise<T>) => Promise<T>
}

type RepositoryTarget = { kind: 'Repository'; id: string; ownerId: string }
export type RepositoryAddress = { username: string; slug?: string | null }
export type RepositoryAddresses<TActor> = (
  actor: TActor,
  input: { subject: string; targets: Array<RepositoryTarget> },
) => Promise<
  | { status: 'ok'; addresses: ReadonlyArray<RepositoryAddress | null | undefined> }
  | { status: 'forbidden' | 'not-found' | 'invalid' }
>
