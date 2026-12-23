import { repositoryFeatureEnabled } from '../domain/repository-features.policy.ts'
import { branchOf, combineHistory } from '../domain/repository-version-control-history.service.ts'
import { emptyMetadata } from '../domain/repository-metadata.vo.ts'
import { reachableVersionHistory } from '../domain/repository-version-control-version-insights.service.ts'
import { compareCommits } from '../domain/repository-version-control-commit.entity.ts'
import { previewMerge } from '../domain/repository-version-control-merge.service.ts'
import { permitsProtectedPull, pullSource } from './repository-pull-access.service.ts'
import type {
  PullView,
  VersionFailure,
  VersionReader,
  VersionScope,
  VersionStore,
  VersionView,
} from '../ports/outbound/repository-store.out-port.ts'

/** One bounded repository workspace projection; cross-repository PRs require current access to both ends. */
export async function readVersionControl(
  subject: string,
  input: VersionScope,
  store: Pick<VersionStore, 'read'>,
  now = Date.now(),
  forkMode: 'skip' | 'all' | 'ranked' | 'preview' = 'preview',
): Promise<VersionView | VersionFailure> {
  if (subject !== input.subject) return { status: 'forbidden' }
  return store.read(async (tx) => {
    const access = await tx.access(input.repositoryId, subject)
    if (!access?.canRead || access.ownerId !== input.ownerId) return { status: 'not-found' }
    const state = await tx.state(input.repositoryId)
    const pulls: Array<PullView> = []
    if (state) {
      for (const stored of state.pulls) {
        const source = await pullSource(tx, subject, access, stored)
        if (!source) continue
        const request = stored.request
        const base = state.commits.find((commit) => commit.id === request.base.headCommitId)
        const head = source.state.commits.find((commit) => commit.id === request.head.headCommitId)
        if (!base || !head) continue
        const changes = compareCommits(base, head)
        if (!changes) continue
        const combined = combineHistory(state.commits, source.state.commits)
        const plan = combined && previewMerge(new Map(combined.map((c) => [c.id, c])), base, head)
        const baseBranch = branchOf(state, request.base.name),
          headBranch = branchOf(source.state, request.head.name)
        const permitted = !baseBranch?.protected || (await permitsProtectedPull(tx, request))
        const left = reachableVersionHistory(state.commits, base.id),
          right = reachableVersionHistory(source.state.commits, head.id)
        if (!left || !right) continue
        const existing = new Set(left.map((item) => item.id))
        pulls.push({
          headOwnerId: stored.headOwnerId,
          commitCount: right.filter((item) => !existing.has(item.id)).length,
          ...(baseBranch?.headCommitId ? { currentBaseCommitId: baseBranch.headCommitId } : {}),
          ...(headBranch?.headCommitId ? { currentHeadCommitId: headBranch.headCommitId } : {}),
          request,
          changes,
          mergeable:
            !access.archived &&
            repositoryFeatureEnabled(access.features, 'mergeCommit') &&
            access.canWrite &&
            source.approved &&
            request.state === 'open' &&
            !request.draft &&
            permitted &&
            baseBranch?.headCommitId === base.id &&
            headBranch?.headCommitId === head.id &&
            Boolean(plan && (plan.kind === 'fast-forward' || !plan.conflicts.length)),
        })
      }
    }
    const parentId = state?.fork?.parentRepositoryId
    const parent = parentId ? await tx.access(parentId, subject) : undefined
    return {
      status: 'ok',
      observedAt: now,
      ...(parentId && parent?.canRead
        ? { upstream: { repositoryId: parentId, ownerId: parent.ownerId } }
        : {}),
      canWrite: access.canWrite,
      canDownload: repositoryFeatureEnabled(access.features, 'downloads'),
      canFork:
        access.owner && access.canWrite && repositoryFeatureEnabled(access.features, 'forking'),
      canManage: access.owner && access.canWrite,
      metadata: access.metadata ?? emptyMetadata,
      tags: state?.tags ?? [],
      defaultBranch: state?.defaultBranch ?? null,
      branches: state?.branches ?? [],
      commits: state?.commits ?? [],
      pulls: pulls.sort(
        (a, b) => b.request.createdAt - a.request.createdAt || b.request.number - a.request.number,
      ),
      forks:
        state && forkMode !== 'skip' ? await tx.forks(input.repositoryId, subject, forkMode) : [],
    }
  })
}

/** Minimal source read for inbox; both endpoints and retained snapshots must still be readable. */
export async function readPullNotificationSource(
  tx: Pick<VersionReader, 'access' | 'state'>,
  repositoryId: string,
  resourceId: string,
  subject: string,
) {
  const access = await tx.access(repositoryId, subject)
  if (!access?.canRead) return undefined
  const state = await tx.state(repositoryId)
  const stored = state?.pulls.find((p) => p.request.id === resourceId)
  if (!stored || stored.request.repositoryId !== repositoryId) return undefined
  const source = await pullSource(tx, subject, access, stored)
  if (!source) return undefined
  const base = state?.commits.find((commit) => commit.id === stored.request.base.headCommitId)
  const head = source.state.commits.find((commit) => commit.id === stored.request.head.headCommitId)
  if (!base || !head || !compareCommits(base, head)) return undefined
  return { number: stored.request.number, title: stored.request.title }
}
