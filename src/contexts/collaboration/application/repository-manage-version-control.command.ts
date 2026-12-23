import {
  repositoryCreation,
  repositoryName,
  repositoryReference,
} from '../domain/repository-definition.factory.ts'
import {
  publicationMessage,
  repositoryFeatureEnabled,
} from '../domain/repository-features.policy.ts'
import { nextWorkNumber } from '../domain/repository-work-number.vo.ts'
import { permitsProtectedPull, pullSource } from './repository-pull-access.service.ts'
import { withinVersionLimits } from '../domain/repository-version-control-limits.specification.ts'
import {
  branchAt,
  branchOf,
  hasOnlyDataEntries,
  historyOf,
  importHistory,
} from '../domain/repository-version-control-history.service.ts'
import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import type { RepositoryMetadata } from '../domain/repository-metadata.vo.ts'
import { collaborationEvent } from '../domain/repository-collaboration-event.event.ts'
import type { CollaborationEventType } from '../domain/repository-collaboration-event.event.ts'
import { changeBranchDirectory } from '../domain/repository-version-control-lifecycle.policy.ts'
import { createTag } from '../domain/repository-version-control-tag.entity.ts'
import { createBranch } from '../domain/repository-version-control-branch.entity.ts'
import { compareCommits, createCommit } from '../domain/repository-version-control-commit.entity.ts'
import { applyReviewIntent, pullVersion } from '../domain/repository-review.policy.ts'
import { mergeIntoBranch } from '../domain/repository-version-control-merge.service.ts'
import { createFork } from '../domain/repository-version-control-fork.service.ts'
import {
  closePullRequest,
  createPullRequest,
  mergePullRequest,
} from '../domain/repository-review-pull-request.aggregate.ts'
import { push } from '../domain/repository-version-control-push.service.ts'
import type { StoredPull, VersionState } from '../domain/repository-version-state.aggregate.ts'
import type {
  VersionAccess,
  VersionCommand,
  VersionResult,
  VersionStore,
  VersionSuccess,
} from '../ports/outbound/repository-store.out-port.ts'
import { changeMetadata, emptyMetadata } from '../domain/repository-metadata.vo.ts'
import type { RepositoryCreation } from '../domain/repository-definition.factory.ts'
import {
  commitToBranch,
  isUnbornVersionHistory,
} from '../domain/repository-version-state.aggregate.ts'

/** Apply one named intent and save its full transition plus receipt in the native transaction. */
export async function manageVersionControl(
  subject: string,
  input: VersionCommand,
  store: Pick<VersionStore, 'write'>,
  facts: { id: string; at: number; fingerprint: string },
): Promise<VersionResult> {
  if (input.subject !== subject) return { status: 'forbidden' }
  return store.write(async (tx) => {
    const access = await tx.access(input.repositoryId, subject)
    if (!access?.canRead || access.ownerId !== input.ownerId) return { status: 'not-found' }
    if (access.archived || (input.action !== 'create-pull' && !access.canWrite))
      return { status: 'forbidden' }
    if (
      [
        'fork',
        'protect-branch',
        'set-default-branch',
        'sync-fork',
        'set-topics',
        'set-properties',
        'set-template',
        'generate-template',
      ].includes(input.action) &&
      !access.owner
    )
      return { status: 'forbidden' }
    const destination = input.action === 'fork' ? input.destinationOrganizationId : undefined
    const destinationVersion = destination ? await tx.forkOwnerVersion?.(destination) : undefined
    if (destination !== undefined && destinationVersion === undefined)
      return { status: 'forbidden' }
    const state = await tx.state(input.repositoryId)

    // Authorize both endpoints before receipt replay. No lineage identifier grants access.
    let sourceState: VersionState | undefined
    let sourceAccess: VersionAccess | undefined
    if (input.action === 'create-pull') {
      sourceAccess = await tx.access(input.headRepositoryId, subject)
      if (!sourceAccess?.canRead || sourceAccess.ownerId !== input.headOwnerId)
        return { status: 'not-found' }
      if (
        input.headRepositoryId === input.repositoryId
          ? !access.canWrite
          : !sourceAccess.owner || !sourceAccess.canWrite
      )
        return { status: 'forbidden' }
      sourceState =
        input.headRepositoryId === input.repositoryId
          ? state
          : await tx.state(input.headRepositoryId)
    }
    const stored =
      'number' in input
        ? state?.pulls.find((pull) => pull.request.number === input.number)
        : undefined
    if ('number' in input && !stored) return { status: 'not-found' }
    const source = stored ? await pullSource(tx, subject, access, stored) : undefined
    if (stored && (!source || (input.action === 'merge-pull' && !source.approved)))
      return { status: 'forbidden' }

    const receipt = await tx.receipt()
    if (receipt) {
      if (
        receipt.fingerprint !== facts.fingerprint ||
        receipt.ownerId !== access.ownerId ||
        receipt.ownerGeneration !== access.ownerGeneration
      )
        return { status: 'conflict' }
      if (input.action === 'fork' || input.action === 'generate-template') {
        const target = receipt.result.repositoryId
          ? await tx.access(receipt.result.repositoryId, subject)
          : undefined
        if (
          !target?.owner ||
          target.ownerId !== (destination ?? subject) ||
          (input.action === 'fork' && target.ownerGeneration !== 0)
        )
          return { status: 'forbidden' }
      }
      return receipt.result
    }

    // A verified receipt replays an existing result. Only new transitions consume these permissions.
    if (
      (input.action === 'fork' && !repositoryFeatureEnabled(access.features, 'forking')) ||
      (input.action === 'create-pull' &&
        (!repositoryFeatureEnabled(access.features, 'pullRequests') ||
          (!repositoryFeatureEnabled(access.features, 'externalProposals') &&
            !access.collaborator))) ||
      (input.action === 'merge-pull' &&
        !repositoryFeatureEnabled(access.features, 'mergeCommit')) ||
      (input.action === 'update-pull-branch' &&
        !repositoryFeatureEnabled(access.features, 'updateBranch'))
    )
      return { status: 'forbidden' }

    /** All accepted results persist their exact intent receipt in the same write. */
    const save = async (
      states: Array<VersionState>,
      result: VersionSuccess,
      newRepository?: RepositoryCreation,
      metadata?: RepositoryMetadata,
    ): Promise<VersionResult> => {
      const eventTypes: Partial<Record<VersionCommand['action'], CollaborationEventType>> = {
        'create-pull': 'pull.created',
        'request-review': 'pull.review-requested',
        'submit-review': 'pull.reviewed',
        'comment-pull': 'pull.commented',
        'merge-pull': 'pull.merged',
      }
      const type = eventTypes[input.action]
      const accepted =
        type && result.number !== undefined
          ? states
              .find((s) => s.repositoryId === input.repositoryId)
              ?.pulls.find((p) => p.request.number === result.number)
          : undefined
      if (type && accepted && !canAdvanceVersion(stored?.collaborationRevision ?? 0))
        return { status: 'conflict' }
      const event =
        type && accepted
          ? collaborationEvent({
              type,
              repositoryId: input.repositoryId,
              resourceKind: 'pull',
              resourceId: accepted.request.id,
              number: accepted.request.number,
              actorId: subject,
              occurredAt: facts.at,
              collaborationRevision: (stored?.collaborationRevision ?? 0) + 1,
              mentionedUserIds: [],
              participantIds: stored
                ? [
                    ...new Set([
                      stored.request.authorId,
                      ...(stored.request.comments ?? []).map((c) => c.actorId),
                      ...(stored.request.reviews ?? []).map((r) => r.actorId),
                    ]),
                  ]
                : [],
              ...(input.action === 'request-review' ? { reviewRequestedId: input.reviewerId } : {}),
            })
          : undefined
      if (event)
        states = states.map((s) =>
          s.repositoryId === input.repositoryId
            ? {
                ...s,
                pulls: s.pulls.map((p) =>
                  p.request.id === event.resourceId
                    ? { ...p, collaborationRevision: event.collaborationRevision }
                    : p,
                ),
              }
            : s,
        )
      if (
        !states.every(withinVersionLimits) ||
        (newRepository && !withinVersionLimits(newRepository.version))
      )
        return { status: 'limit' }
      const ok = await tx.save({
        ...(input.action === 'create-pull' && result.number !== undefined
          ? { allocatedNumber: result.number }
          : {}),
        states,
        ...(event ? { event } : {}),
        ...(metadata ? { metadata } : {}),
        receipt: {
          fingerprint: facts.fingerprint,
          ownerId: access.ownerId,
          ownerGeneration: access.ownerGeneration,
          result,
        },
        ...(newRepository ? { newRepository } : {}),
        ...(destinationVersion !== undefined && { destinationVersion }),
      })
      return ok ? result : { status: 'conflict' }
    }
    if (
      input.action === 'set-topics' ||
      input.action === 'set-properties' ||
      input.action === 'set-template'
    ) {
      if (
        input.action === 'set-template' &&
        input.enabled &&
        !state?.branches.some(
          (branch) => branch.name === state.defaultBranch && branch.headCommitId,
        )
      )
        return { status: 'invalid' }
      const metadata = changeMetadata(
        access.metadata ?? emptyMetadata,
        input.expectedVersion,
        input,
      )
      return metadata ? save([], { status: 'ok' }, undefined, metadata) : { status: 'conflict' }
    }
    if (input.action === 'generate-template') {
      const metadata = access.metadata ?? emptyMetadata
      if (!metadata.isTemplate || metadata.version !== input.expectedVersion || !state)
        return { status: 'conflict' }
      const currentSource = branchAt(state, state.defaultBranch, input.expectedHeadCommitId)
      const head = currentSource && state.commits.find((c) => c.id === currentSource.headCommitId)
      const name = repositoryName(input.name)
      if (!head || !name || !hasOnlyDataEntries([head])) return { status: 'invalid' }
      const commit = createCommit(
        {
          id: facts.id,
          repositoryId: facts.id,
          rootRepositoryId: facts.id,
          authorId: subject,
          committedAt: facts.at,
          message: 'Initialize from template',
          snapshot: head.snapshot.map((entry) => ({
            ...entry,
            sourceRepositoryId: facts.id,
            revisionId: facts.id,
          })),
        },
        null,
      )
      if (!commit) return { status: 'invalid' }
      const branch = createBranch(
        {
          repositoryId: facts.id,
          rootRepositoryId: facts.id,
          name: 'main',
          createdBy: subject,
          createdAt: facts.at,
        },
        commit,
      )!
      const creation = repositoryCreation(
        repositoryReference(facts.id, name, { id: subject, kind: 'User' }),
        {
          repositoryId: facts.id,
          defaultBranch: branch.name,
          branches: [branch],
          commits: [commit],
          pulls: [],
        },
      )
      return creation
        ? save([], { status: 'ok', repositoryId: facts.id }, creation)
        : { status: 'invalid' }
    }
    if (input.action === 'initialize' || input.action === 'push') {
      const current = state
      if (!current) return { status: 'invalid' }
      if (input.action === 'initialize' && !isUnbornVersionHistory(current))
        return { status: 'conflict' }
      const result = commitToBranch(
        current,
        input.action === 'initialize' ? current.defaultBranch : input.branch,
        input.action === 'initialize' ? null : input.expectedHeadCommitId,
        input.action === 'initialize'
          ? null
          : {
              resourceId: input.resourceId,
              content: input.content,
              format: input.format,
              expectedRevisionId: input.sha,
            },
        {
          id: facts.id,
          authorId: subject,
          at: facts.at,
          message: input.action === 'initialize' ? 'Initialize versioned data' : input.message,
        },
      )
      return result.status === 'ok'
        ? save([result.state], { status: 'ok', commitId: result.commitId })
        : { status: result.status }
    }
    if (!state) return { status: 'not-found' }
    if (
      input.action === 'rename-branch' ||
      input.action === 'delete-branch' ||
      input.action === 'set-default-branch' ||
      input.action === 'protect-branch'
    ) {
      if (state.defaultBranch === input.branch && !access.owner) return { status: 'forbidden' }
      const next = changeBranchDirectory(state, input)
      return next ? save([next], { status: 'ok' }) : { status: 'conflict' }
    }
    if (input.action === 'create-tag') {
      if (state.tags?.some((tag) => tag.name === input.name)) return { status: 'conflict' }
      const commit = state.commits.find((c) => c.id === input.commitId)
      if (!commit || !historyOf(state, commit.id)) return { status: 'not-found' }
      const tag = createTag(input.name, commit, subject, facts.at)
      return tag
        ? save([{ ...state, tags: [...(state.tags ?? []), tag] }], {
            status: 'ok',
            commitId: commit.id,
          })
        : { status: 'invalid' }
    }
    if (input.action === 'delete-tag') {
      const tag = state.tags?.find((t) => t.name === input.name)
      if (!tag || tag.commitId !== input.expectedCommitId) return { status: 'conflict' }
      return save([{ ...state, tags: state.tags!.filter((t) => t !== tag) }], { status: 'ok' })
    }
    if (input.action === 'sync-fork') {
      const upstream = state.fork?.parentRepositoryId
      if (!upstream) return { status: 'invalid' }
      const allowed = await tx.access(upstream, subject)
      // A read grant does not authorize a separately retained copy.
      if (!allowed?.owner || !allowed.canRead || allowed.archived) return { status: 'forbidden' }
      const currentSource = await tx.state(upstream)
      const branch = branchAt(state, input.branch, input.expectedHeadCommitId)
      const head = branchAt(currentSource, input.upstreamBranch, input.expectedUpstreamHeadCommitId)
      if (!currentSource || !head || !branch || branch.protected) return { status: 'conflict' }
      const commits = importHistory(state, currentSource, head.headCommitId)
      if (typeof commits === 'string') return { status: commits }
      const next = push(
        branch,
        input.expectedHeadCommitId,
        head.headCommitId,
        new Map(commits.map((c) => [c.id, c])),
      )
      return next
        ? save(
            [{ ...state, commits, branches: state.branches.map((b) => (b === branch ? next : b)) }],
            { status: 'ok', commitId: next.headCommitId },
          )
        : { status: 'conflict' }
    }
    if (input.action === 'create-branch' || input.action === 'fork') {
      const name = input.action === 'create-branch' ? input.sourceBranch : input.branch
      const branch = branchAt(state, name, input.expectedHeadCommitId)
      if (!branch) return { status: 'conflict' }
      const history = historyOf(state, branch.headCommitId)
      const head = history?.at(-1)
      if (!history || !head || !hasOnlyDataEntries(history)) return { status: 'invalid' }
      if (input.action === 'create-branch') {
        if (branchOf(state, input.name) || state.retiredBranches?.includes(input.name))
          return { status: 'conflict' }
        const next = createBranch(
          {
            repositoryId: state.repositoryId,
            rootRepositoryId: branch.rootRepositoryId,
            name: input.name,
            createdBy: subject,
            createdAt: facts.at,
          },
          head,
        )
        return next
          ? save([{ ...state, branches: [...state.branches, next] }], {
              status: 'ok',
              commitId: head.id,
            })
          : { status: 'invalid' }
      }
      if (input.defaultBranchOnly && branch.name !== state.defaultBranch)
        return { status: 'conflict' }
      const forkName = repositoryName(input.name)
      if (!forkName) return { status: 'invalid' }
      const created = createFork(
        { repositoryId: facts.id, createdBy: subject, createdAt: facts.at },
        branch,
        head,
      )
      if (!created) return { status: 'invalid' }
      // Copy only the selected retained history. The destination establishes its own grants.
      const forkState: VersionState = {
        repositoryId: facts.id,
        defaultBranch: created.branch.name,
        fork: created.fork,
        branches: [created.branch],
        commits: history,
        pulls: [],
      }
      const creation = repositoryCreation(
        repositoryReference(
          facts.id,
          forkName,
          destination ? { id: destination, kind: 'Organization' } : { id: subject, kind: 'User' },
        ),
        forkState,
      )
      return creation
        ? save([], { status: 'ok', repositoryId: facts.id }, creation)
        : { status: 'invalid' }
    }
    if (input.action === 'create-pull') {
      if (!sourceState || !sourceAccess) return { status: 'not-found' }
      const base = branchAt(state, input.baseBranch, input.expectedBaseCommitId)
      const head = branchAt(sourceState, input.headBranch, input.expectedHeadCommitId)
      if (!base || !head) return { status: 'conflict' }
      if (!historyOf(state, base.headCommitId) || !historyOf(sourceState, head.headCommitId))
        return { status: 'invalid' }
      const number = nextWorkNumber(
        await tx.lastWorkNumber(),
        state.pulls.map((p) => p.request.number),
      )
      if (!number) return { status: 'limit' }
      const request = createPullRequest(
        {
          id: facts.id,
          number,
          title: input.title,
          authorId: subject,
          createdAt: facts.at,
        },
        base,
        head,
      )
      if (!request) return { status: 'invalid' }
      const pull: StoredPull = {
        request: {
          ...request,
          ...(input.body !== undefined ? { body: input.body } : {}),
          ...(input.maintainerCanModify !== undefined && {
            maintainerCanModify: input.maintainerCanModify,
          }),
          ...(input.draft !== undefined ? { draft: input.draft } : {}),
        },
        baseOwnerId: access.ownerId,
        baseGeneration: access.ownerGeneration,
        headOwnerId: sourceAccess.ownerId,
        headGeneration: sourceAccess.ownerGeneration,
      }
      return save([{ ...state, pulls: [...state.pulls, pull] }], {
        status: 'ok',
        number: request.number,
      })
    }
    if (!stored || !source) return { status: 'not-found' }
    const request = stored.request
    const version = pullVersion(request)
    if ('expectedRevision' in input ? (input.expectedRevision ?? 1) !== version : version !== 1)
      return { status: 'conflict' }
    const replacePull = (next: typeof request) =>
      state.pulls.map((p) =>
        p === stored
          ? {
              ...stored,
              request: {
                ...next,
                updatedAt: Math.max(facts.at, request.updatedAt ?? request.createdAt),
              },
            }
          : p,
      )
    const updatePull = (next: typeof request) =>
      save([{ ...state, pulls: replacePull(next) }], { status: 'ok', number: request.number })
    if (input.action === 'update-pull-branch') {
      if (request.state !== 'open' || !source.approved) return { status: 'conflict' }
      const same = request.head.repositoryId === state.repositoryId
      const headAccess = await tx.access(request.head.repositoryId, subject)
      // Cross-repository copying requires ownership at both endpoints.
      if (
        (request.maintainerCanModify === false && subject !== request.authorId) ||
        !headAccess?.canWrite ||
        headAccess.archived ||
        (!same && (!access.owner || !headAccess.owner))
      )
        return { status: 'forbidden' }
      const base = branchAt(state, request.base.name, input.expectedBaseCommitId)
      const head = branchAt(source.state, request.head.name, input.expectedHeadCommitId)
      if (!base || !head || head.protected) return { status: 'conflict' }
      const commits = importHistory(source.state, state, base.headCommitId)
      if (typeof commits === 'string') return { status: commits }
      const map = new Map(commits.map((c) => [c.id, c]))
      if (!map.has(head.headCommitId) || !map.has(base.headCommitId)) return { status: 'invalid' }
      // Unlike accepting a proposal, updating an already synchronized branch is not a new transition.
      if (head.headCommitId === base.headCommitId) return { status: 'conflict' }
      const merged = mergeIntoBranch(head, base.headCommitId, map, {
        id: facts.id,
        repositoryId: source.state.repositoryId,
        authorId: subject,
        committedAt: facts.at,
        message: 'Update pull request branch #' + request.number,
      })
      if (!merged) return { status: 'conflict' }
      const { branch, commit } = merged
      const history = commit ? [...commits, commit] : commits
      const updatedSource = {
        ...source.state,
        commits: history,
        branches: source.state.branches.map((b) => (b === head ? branch : b)),
      }
      if (!canAdvanceVersion(version)) return { status: 'conflict' }
      const updatedRequest = {
        ...request,
        revision: version + 1,
        base: { ...request.base, headCommitId: base.headCommitId },
        head: { ...request.head, headCommitId: branch.headCommitId },
      }
      const pulls = replacePull(updatedRequest)
      return save(same ? [{ ...updatedSource, pulls }] : [{ ...state, pulls }, updatedSource], {
        status: 'ok',
        commitId: branch.headCommitId,
        number: request.number,
      })
    }
    if (input.action === 'reopen-pull' || input.action === 'refresh-pull') {
      if (request.state !== (input.action === 'reopen-pull' ? 'closed' : 'open'))
        return { status: 'conflict' }
      if (!source.approved) return { status: 'forbidden' }
      const base = branchAt(state, request.base.name, input.expectedBaseCommitId)
      const head = branchAt(source.state, request.head.name, input.expectedHeadCommitId)
      if (!base || !head || base.headCommitId === head.headCommitId) return { status: 'conflict' }
      if (!canAdvanceVersion(version)) return { status: 'conflict' }
      const { state: oldState, ...rest } = request
      // Reopening keeps the original numbered identity and immutable review/comment facts.
      const {
        closedBy: oldBy,
        closedAt: oldAt,
        ...open
      } = rest as typeof rest & { closedBy?: string; closedAt?: number }
      return updatePull({
        ...open,
        ...(oldState === 'closed' && oldBy && oldAt !== undefined
          ? { closedHistory: [...(request.closedHistory ?? []), { actorId: oldBy, at: oldAt }] }
          : {}),
        state: 'open',
        base: { ...request.base, headCommitId: base.headCommitId },
        head: { ...request.head, headCommitId: head.headCommitId },
        revision: version + 1,
      })
    }
    if (
      input.action === 'request-review' ||
      input.action === 'remove-review-request' ||
      input.action === 'submit-review' ||
      input.action === 'dismiss-review' ||
      input.action === 'update-pull' ||
      input.action === 'comment-pull'
    ) {
      if (input.action === 'dismiss-review' && !access.owner) return { status: 'forbidden' }
      if (
        input.action === 'request-review' &&
        (!(await tx.access(input.repositoryId, input.reviewerId))?.canWrite ||
          !(await tx.access(request.head.repositoryId, input.reviewerId))?.canRead)
      )
        return { status: 'forbidden' }
      if (
        input.action === 'submit-review' &&
        (!branchAt(state, request.base.name, request.base.headCommitId) ||
          !branchAt(source.state, request.head.name, request.head.headCommitId))
      )
        return { status: 'conflict' }
      if (input.action === 'comment-pull' && input.resourceId) {
        const commit = source.state.commits.find((c) => c.id === request.head.headCommitId)
        const base = state.commits.find((c) => c.id === request.base.headCommitId)
        if (
          !commit ||
          !base ||
          !compareCommits(base, commit)?.some(
            (change) =>
              ('before' in change && change.before.resourceId === input.resourceId) ||
              ('after' in change && change.after.resourceId === input.resourceId),
          )
        )
          return { status: 'invalid' }
      }
      const next = applyReviewIntent(request, input, subject, facts.id, facts.at)
      return next ? updatePull(next) : { status: 'conflict' }
    }
    if (input.action === 'close-pull') {
      const closed = closePullRequest(request, subject, facts.at)
      return closed ? updatePull(closed) : { status: 'conflict' }
    }
    const base = branchAt(state, request.base.name, request.base.headCommitId)
    const head = branchAt(source.state, request.head.name, request.head.headCommitId)
    if (!base || !head || request.state !== 'open') return { status: 'conflict' }
    if (base.protected) {
      if (!(await permitsProtectedPull(tx, request))) return { status: 'forbidden' }
    }
    const commits = importHistory(state, source.state, head.headCommitId)
    if (typeof commits === 'string') return { status: commits }
    const merged = mergePullRequest(
      request,
      base,
      head,
      subject,
      facts.at,
      new Map(commits.map((item) => [item.id, item])),
      { id: facts.id, message: publicationMessage(access.features, request) },
    )
    if (!merged) return { status: 'conflict' }
    return save(
      [
        {
          ...state,
          commits: merged.commit ? [...commits, merged.commit] : commits,
          branches: state.branches.map((b) => (b.name === merged.branch.name ? merged.branch : b)),
          pulls: replacePull(merged.pullRequest),
        },
      ],
      { status: 'ok', commitId: merged.branch.headCommitId, number: request.number },
    )
  })
}
