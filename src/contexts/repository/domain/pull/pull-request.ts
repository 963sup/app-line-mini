import type { Branch } from '../branches/branch.ts'
import type { Commit } from '../commits/commit.ts'
import { push } from '../push/push.ts'

/** A proposal fixes both endpoint identities and their observed HEADs. */
export type PullEndpoint = Readonly<Pick<Branch, 'repositoryId' | 'name' | 'headCommitId'>>

/** A pull request belongs to the base repository; terminal states retain the accepted or closed fact. */
export type PullRequest = Readonly<{
  id: string
  number: number
  repositoryId: string
  rootRepositoryId: string
  title: string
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
function endpoint(branch: Branch): PullEndpoint {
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
    base: endpoint(base),
    head: endpoint(head),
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
function matches(point: PullEndpoint, branch: Branch, rootRepositoryId: string): boolean {
  return (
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
): { pullRequest: PullRequest; branch: Branch } | undefined {
  if (
    request.state !== 'open' ||
    !actorId.trim() ||
    !Number.isSafeInteger(at) ||
    at < request.createdAt ||
    !matches(request.base, base, request.rootRepositoryId) ||
    !matches(request.head, head, request.rootRepositoryId)
  )
    return undefined

  const branch = push(base, request.base.headCommitId, request.head.headCommitId, commits)
  if (!branch) return undefined
  return {
    branch,
    pullRequest: Object.freeze({
      ...request,
      state: 'merged' as const,
      mergedBy: actorId,
      mergedAt: at,
      mergeCommitId: branch.headCommitId,
    }),
  }
}
