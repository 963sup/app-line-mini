import { hasBranchHead } from './repository-version-control-branch.entity.ts'
import type { Branch, CommittedBranch } from './repository-version-control-branch.entity.ts'
import type { Commit } from './repository-version-control-commit.entity.ts'
import { mergeIntoBranch } from './repository-version-control-merge.service.ts'

export type Review = Readonly<{
  id: string
  actorId: string
  headCommitId: string
  baseCommitId: string
  verdict: 'approved' | 'changes-requested' | 'commented'
  body: string
  submittedAt: number
  dismissedAt?: number
}>
export type PullComment = Readonly<{
  id: string
  actorId: string
  body: string
  createdAt: number
  resourceId?: string
  headCommitId?: string
}>
/** A proposal fixes both endpoint identities and their observed HEADs. */
type PullEndpoint = Readonly<Pick<CommittedBranch, 'repositoryId' | 'name' | 'headCommitId'>>

/** A pull request belongs to the base repository; terminal states retain the accepted or closed fact. */
export type PullRequest = Readonly<{
  id: string
  number: number
  repositoryId: string
  rootRepositoryId: string
  title: string
  body?: string
  updatedAt?: number
  maintainerCanModify?: boolean
  draft?: boolean
  revision?: number
  closedHistory?: ReadonlyArray<{ actorId: string; at: number }>
  requestedReviewers?: ReadonlyArray<string>
  reviews?: ReadonlyArray<Review>
  comments?: ReadonlyArray<PullComment>
  authorId: string
  createdAt: number
  base: PullEndpoint
  head: PullEndpoint
}> &
  (
    | Readonly<{ state: 'open' }>
    | Readonly<{ state: 'closed'; closedBy: string; closedAt: number }>
    | Readonly<{ state: 'merged'; mergedBy: string; mergedAt: number; mergeCommitId: string }>
  )

/** Capture endpoint values rather than retain references to movable branches. */
function toPullEndpoint(branch: CommittedBranch): PullEndpoint {
  return Object.freeze({
    repositoryId: branch.repositoryId,
    name: branch.name,
    headCommitId: branch.headCommitId,
  })
}

/** A proposal cannot compare unrelated repository histories, itself, or identical heads. */
export function createPullRequest(
  input: Pick<PullRequest, 'id' | 'number' | 'title' | 'authorId' | 'createdAt'>,
  base: Branch,
  head: Branch,
): PullRequest | undefined {
  const title = input.title.trim()
  if (
    !hasBranchHead(base) ||
    !hasBranchHead(head) ||
    !input.id.trim() ||
    !input.authorId.trim() ||
    !title ||
    !Number.isSafeInteger(input.number) ||
    input.number < 1 ||
    !Number.isSafeInteger(input.createdAt) ||
    input.createdAt < 0 ||
    base.rootRepositoryId !== head.rootRepositoryId ||
    (base.repositoryId === head.repositoryId && base.name === head.name) ||
    base.headCommitId === head.headCommitId
  )
    return undefined

  return Object.freeze({
    ...input,
    title,
    repositoryId: base.repositoryId,
    rootRepositoryId: base.rootRepositoryId,
    base: toPullEndpoint(base),
    head: toPullEndpoint(head),
    state: 'open' as const,
  })
}

/** Close an unmerged proposal without changing either branch. */
export function closePullRequest(
  request: PullRequest,
  actorId: string,
  at: number,
): PullRequest | undefined {
  if (
    request.state !== 'open' ||
    !actorId.trim() ||
    !Number.isSafeInteger(at) ||
    at < request.createdAt
  )
    return undefined
  return Object.freeze({ ...request, state: 'closed' as const, closedBy: actorId, closedAt: at })
}

/** Check both pinned endpoint identities against current source state. */
function matchesPullEndpoint(
  point: PullEndpoint,
  branch: Branch,
  rootRepositoryId: string,
): branch is CommittedBranch {
  return (
    hasBranchHead(branch) &&
    point.repositoryId === branch.repositoryId &&
    point.name === branch.name &&
    point.headCommitId === branch.headCommitId &&
    branch.rootRepositoryId === rootRepositoryId
  )
}

/** Return the merged proposal and fast-forwarded base as one indivisible transition candidate. */
export function mergePullRequest(
  request: PullRequest,
  base: Branch,
  head: Branch,
  actorId: string,
  at: number,
  commits: ReadonlyMap<string, Commit>,
  merge?: { id: string; message: string },
): { pullRequest: PullRequest; branch: CommittedBranch; commit?: Commit } | undefined {
  if (
    request.state !== 'open' ||
    request.draft ||
    !actorId.trim() ||
    !Number.isSafeInteger(at) ||
    at < request.createdAt ||
    !matchesPullEndpoint(request.base, base, request.rootRepositoryId) ||
    !matchesPullEndpoint(request.head, head, request.rootRepositoryId)
  )
    return undefined

  const advanced = mergeIntoBranch(
    base,
    head.headCommitId,
    commits,
    merge && { ...merge, repositoryId: base.repositoryId, authorId: actorId, committedAt: at },
  )
  if (!advanced) return
  return {
    ...advanced,
    pullRequest: Object.freeze({
      ...request,
      state: 'merged' as const,
      mergedBy: actorId,
      mergedAt: at,
      mergeCommitId: advanced.branch.headCommitId,
    }),
  }
}
