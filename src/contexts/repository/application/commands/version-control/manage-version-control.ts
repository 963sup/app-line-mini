import {
  collaborationEvent,
  type CollaborationEventType,
} from '../../../domain/repository/collaboration-event.ts'
import { changeBranchDirectory } from '../../../domain/branches/lifecycle.ts'
import { createTag } from '../../../domain/tags/tag.ts'
import { createBranch } from '../../../domain/branches/branch.ts'
import {
  createCommit,
  compareCommits,
  reachableCommits,
  type Commit,
  type SnapshotEntry,
} from '../../../domain/commits/commit.ts'
import { applyReviewIntent, currentDecisions, pullVersion } from '../../../domain/pull/review.ts'
import { sameCommit, previewMerge, createMergeCommit } from '../../../domain/commits/merge.ts'
import { createFork } from '../../../domain/fork/fork.ts'
import {
  createPullRequest,
  closePullRequest,
  mergePullRequest,
} from '../../../domain/pull/pull-request.ts'
import { push } from '../../../domain/push/push.ts'
import type {
  VersionAccess,
  VersionCommand,
  VersionResult,
  VersionStore,
  VersionState,
  VersionSuccess,
  StoredPull,
  VersionReader,
} from '../../ports/out/version-control/store.ts'
import { changeMetadata, emptyMetadata } from '../../../domain/repository/metadata.ts'
import { repositoryName } from '../../../domain/repository/repository.ts'
import {
  initialVersionHistory,
  isUnbornVersionHistory,
} from '../../../domain/repository/initial-version.ts'

/** MVP caps bound the single transactional history document and reads; no silent pruning. */
export function withinVersionLimits(state: VersionState): boolean {
  return (
    state.branches.length <= 12 &&
    state.commits.length <= 64 &&
    state.pulls.length <= 32 &&
    (state.tags?.length ?? 0) <= 64 &&
    (state.retiredBranches?.length ?? 0) <= 64 &&
    state.commits.every((commit) => commit.snapshot.length <= 12) &&
    new TextEncoder().encode(JSON.stringify(state)).length <= 350_000
  )
}

/** Stable, local branch lookup; the selected head must belong to the captured history. */
export function branchOf(state: VersionState, name: string) {
  return state.branches.find((branch) => branch.name === name)
}

/** Resolve a complete ancestry chain from the repository-local retained history. */
export function historyOf(state: VersionState, headId: string): Commit[] | undefined {
  const map = new Map(state.commits.map((commit) => [commit.id, commit]))
  const head = map.get(headId)
  return head && map.size === state.commits.length
    ? reachableCommits(map, head.rootRepositoryId, headId)
    : undefined
}

/** Existing copied commits must be identical; otherwise the identity is invalid. */
export function combineHistory(base: Commit[], incoming: Commit[]): Commit[] | undefined {
  const map = new Map(base.map((commit) => [commit.id, commit]))
  for (const commit of incoming) {
    const existing = map.get(commit.id)
    if (existing && !sameCommit(existing, commit)) return
    map.set(commit.id, existing ?? commit)
  }
  return [...map.values()]
}

/** Only a retained, explicitly versioned data document can enter this first deployed slice. */
function dataOnly(commits: readonly Commit[]): boolean {
  return commits.every((commit) => commit.snapshot.every((entry) => entry.kind === 'data'))
}

/** A source owner must still authorize an independent copy when the target accepts a cross-repository pull. */
export async function pullSource(
  reader: VersionReader,
  subject: string,
  base: VersionAccess,
  stored: StoredPull,
) {
  const { request } = stored
  const access = await reader.access(request.head.repositoryId, subject)
  if (!access?.canRead) return
  if (
    base.ownerId !== stored.baseOwnerId ||
    base.ownerGeneration !== stored.baseGeneration ||
    access.ownerId !== stored.headOwnerId ||
    access.ownerGeneration !== stored.headGeneration
  )
    return
  const state = await reader.state(request.head.repositoryId)
  if (!state) return
  const approved =
    request.head.repositoryId === request.base.repositoryId ||
    (await reader.access(request.head.repositoryId, request.authorId))?.owner === true
  return { state, approved }
}

/** Apply one named intent and save its full transition plus receipt in the native transaction. */
export async function manageVersionControl(
  subject: string,
  input: VersionCommand,
  store: VersionStore,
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
      if (
        (input.action === 'fork' || input.action === 'generate-template') &&
        (!receipt.result.repositoryId ||
          !(await tx.access(receipt.result.repositoryId, subject))?.owner)
      )
        return { status: 'forbidden' }
      return receipt.result
    }

    /** All accepted results persist their exact intent receipt in the same write. */
    const save = async (
      states: VersionState[],
      result: VersionSuccess,
      newRepository?: { id: string; ownerId: string; name: string },
      metadata?: import('../../../domain/repository/metadata.ts').RepositoryMetadata,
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
      // Even an accepted fork or metadata intent can leave durable references to the initial history.
      // Consume the creation-only marker in the same transaction as the first accepted version command.
      if (state?.creationOnly) {
        const source = states.find((s) => s.repositoryId === input.repositoryId) ?? state
        const retained = { ...source }
        delete retained.creationOnly
        states = [...states.filter((s) => s.repositoryId !== input.repositoryId), retained]
      }
      if (!states.every(withinVersionLimits)) return { status: 'limit' }
      const ok = await tx.save({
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
      const source = branchOf(state, state.defaultBranch)
      const head = source && state.commits.find((c) => c.id === source.headCommitId)
      const name = repositoryName(input.name)
      if (!head || head.id !== input.expectedHeadCommitId || !name || !dataOnly([head]))
        return { status: 'invalid' }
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
      return save(
        [
          {
            repositoryId: facts.id,
            defaultBranch: 'main',
            branches: [branch],
            commits: [commit],
            pulls: [],
          },
        ],
        { status: 'ok', repositoryId: facts.id },
        { id: facts.id, ownerId: subject, name },
      )
    }
    if (input.action === 'initialize') {
      if (state && !isUnbornVersionHistory(state)) return { status: 'conflict' }
      const initial = initialVersionHistory(
        input.repositoryId,
        subject,
        facts,
        undefined,
        state?.branches[0],
      )
      if (!initial) return { status: 'invalid' }
      return save([initial], { status: 'ok', commitId: facts.id })
    }
    if (input.action === 'push' && (!state || isUnbornVersionHistory(state))) {
      // A null expected HEAD is an explicit first commit, not a wildcard.
      if (input.expectedHeadCommitId !== null || input.branch !== 'main')
        return { status: 'conflict' }
      if (input.content === null) return { status: 'invalid' }
      const initial = initialVersionHistory(
        input.repositoryId,
        subject,
        facts,
        {
          resourceId: input.resourceId,
          content: input.content,
          message: input.message,
        },
        state?.branches[0],
      )
      return initial ? save([initial], { status: 'ok', commitId: facts.id }) : { status: 'invalid' }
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
      const source = await tx.state(upstream)
      const branch = branchOf(state, input.branch)
      const head = source && branchOf(source, input.upstreamBranch)
      if (
        !source ||
        !head ||
        !branch ||
        branch.protected ||
        head.headCommitId !== input.expectedUpstreamHeadCommitId ||
        branch.headCommitId !== input.expectedHeadCommitId
      )
        return { status: 'conflict' }
      const incoming = historyOf(source, head.headCommitId)
      if (!incoming || !dataOnly(incoming)) return { status: 'invalid' }
      const commits = combineHistory(state.commits, incoming)
      if (!commits) return { status: 'conflict' }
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
    const replaceBranch = (branch: (typeof state.branches)[number]) =>
      state.branches.map((current) => (current.name === branch.name ? branch : current))

    if (input.action === 'create-branch' || input.action === 'fork') {
      const name = input.action === 'create-branch' ? input.sourceBranch : input.branch
      const branch = branchOf(state, name)
      if (!branch || branch.headCommitId !== input.expectedHeadCommitId)
        return { status: 'conflict' }
      const history = historyOf(state, branch.headCommitId)
      const head = history?.at(-1)
      if (!history || !head || !dataOnly(history)) return { status: 'invalid' }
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
      const forkName = repositoryName(input.name)
      if (!forkName) return { status: 'invalid' }
      const created = createFork(
        { repositoryId: facts.id, createdBy: subject, createdAt: facts.at },
        branch,
        head,
      )
      if (!created) return { status: 'invalid' }
      // Explicit copy of the chosen branch history into the actor's personal repository; no borrowed read rights.
      const forkState: VersionState = {
        repositoryId: facts.id,
        defaultBranch: created.branch.name,
        fork: created.fork,
        branches: [created.branch],
        commits: history,
        pulls: [],
      }
      return save(
        [forkState],
        { status: 'ok', repositoryId: facts.id },
        { id: facts.id, ownerId: subject, name: forkName },
      )
    }
    if (input.action === 'push') {
      const branch = branchOf(state, input.branch)
      if (branch?.protected) return { status: 'forbidden' }
      if (!branch || branch.headCommitId !== input.expectedHeadCommitId)
        return { status: 'conflict' }
      if (branch.headCommitId === null || input.expectedHeadCommitId === null)
        return { status: 'conflict' }
      const history = historyOf(state, branch.headCommitId)
      const parent = history?.at(-1)
      if (!history || !parent || !dataOnly(history)) return { status: 'invalid' }
      const old = parent.snapshot.find(
        (entry) => entry.kind === 'data' && entry.resourceId === input.resourceId,
      )
      if (input.content === null ? !old : old?.kind === 'data' && old.content === input.content)
        return { status: 'invalid' }
      const snapshot: SnapshotEntry[] = parent.snapshot.filter(
        (entry) => entry.resourceId !== input.resourceId,
      )
      if (input.content !== null)
        snapshot.push({
          kind: 'data',
          resourceId: input.resourceId,
          sourceRepositoryId: state.repositoryId,
          revisionId: facts.id,
          content: input.content,
        })
      snapshot.sort((a, b) => a.resourceId.localeCompare(b.resourceId))
      const commit = createCommit(
        {
          id: facts.id,
          repositoryId: state.repositoryId,
          rootRepositoryId: branch.rootRepositoryId,
          authorId: subject,
          committedAt: facts.at,
          message: input.message,
          snapshot,
        },
        parent,
      )
      if (!commit) return { status: 'invalid' }
      const commits = [...state.commits, commit]
      const next = push(
        branch,
        input.expectedHeadCommitId,
        commit.id,
        new Map(commits.map((item) => [item.id, item])),
      )
      return next
        ? save([{ ...state, commits, branches: replaceBranch(next) }], {
            status: 'ok',
            commitId: commit.id,
          })
        : { status: 'conflict' }
    }
    if (input.action === 'create-pull') {
      if (!sourceState || !sourceAccess) return { status: 'not-found' }
      const base = branchOf(state, input.baseBranch)
      const head = branchOf(sourceState, input.headBranch)
      if (
        !base ||
        !head ||
        base.headCommitId !== input.expectedBaseCommitId ||
        head.headCommitId !== input.expectedHeadCommitId
      )
        return { status: 'conflict' }
      if (!historyOf(state, base.headCommitId) || !historyOf(sourceState, head.headCommitId))
        return { status: 'invalid' }
      const request = createPullRequest(
        {
          id: facts.id,
          number: state.pulls.length + 1,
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
    const updatePull = (next: typeof request) =>
      save(
        [
          {
            ...state,
            pulls: state.pulls.map((p) => (p === stored ? { ...stored, request: next } : p)),
          },
        ],
        { status: 'ok', number: request.number },
      )
    if (input.action === 'update-pull-branch') {
      if (request.state !== 'open' || !source.approved) return { status: 'conflict' }
      const same = request.head.repositoryId === state.repositoryId
      const headAccess = await tx.access(request.head.repositoryId, subject)
      // Cross-repository copying requires ownership at both endpoints.
      if (
        !headAccess?.canWrite ||
        headAccess.archived ||
        (!same && (!access.owner || !headAccess.owner))
      )
        return { status: 'forbidden' }
      const base = branchOf(state, request.base.name)
      const head = branchOf(source.state, request.head.name)
      if (
        !base ||
        !head ||
        head.protected ||
        base.headCommitId !== input.expectedBaseCommitId ||
        head.headCommitId !== input.expectedHeadCommitId
      )
        return { status: 'conflict' }
      const incoming = historyOf(state, base.headCommitId)
      if (!incoming || !dataOnly(incoming)) return { status: 'invalid' }
      const commits = combineHistory(source.state.commits, incoming)
      if (!commits) return { status: 'conflict' }
      const map = new Map(commits.map((c) => [c.id, c]))
      const ours = map.get(head.headCommitId),
        theirs = map.get(base.headCommitId)
      if (!ours || !theirs) return { status: 'invalid' }
      const plan = previewMerge(map, ours, theirs)
      if (!plan || (plan.kind === 'merge' && plan.conflicts.length)) return { status: 'conflict' }
      const merged =
        plan.kind === 'fast-forward'
          ? plan.head
          : createMergeCommit(map, ours, theirs, {
              id: facts.id,
              repositoryId: source.state.repositoryId,
              authorId: subject,
              committedAt: facts.at,
              message: 'Update pull request branch #' + request.number,
            })
      if (!merged) return { status: 'conflict' }
      const history = map.has(merged.id) ? commits : [...commits, merged]
      const branch = push(
        head,
        head.headCommitId,
        merged.id,
        new Map(history.map((c) => [c.id, c])),
      )
      if (!branch) return { status: 'conflict' }
      const updatedSource = {
        ...source.state,
        commits: history,
        branches: source.state.branches.map((b) => (b === head ? branch : b)),
      }
      const updatedRequest = {
        ...request,
        revision: version + 1,
        base: { ...request.base, headCommitId: base.headCommitId },
        head: { ...request.head, headCommitId: merged.id },
      }
      const pulls = state.pulls.map((p) =>
        p === stored ? { ...stored, request: updatedRequest } : p,
      )
      return save(same ? [{ ...updatedSource, pulls }] : [{ ...state, pulls }, updatedSource], {
        status: 'ok',
        commitId: merged.id,
        number: request.number,
      })
    }
    if (input.action === 'reopen-pull' || input.action === 'refresh-pull') {
      if (request.state !== (input.action === 'reopen-pull' ? 'closed' : 'open'))
        return { status: 'conflict' }
      if (!source.approved) return { status: 'forbidden' }
      const base = branchOf(state, request.base.name),
        head = branchOf(source.state, request.head.name)
      if (
        !base ||
        !head ||
        base.headCommitId !== input.expectedBaseCommitId ||
        head.headCommitId !== input.expectedHeadCommitId ||
        base.headCommitId === head.headCommitId
      )
        return { status: 'conflict' }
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
        (branchOf(state, request.base.name)?.headCommitId !== request.base.headCommitId ||
          branchOf(source.state, request.head.name)?.headCommitId !== request.head.headCommitId)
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
      return closed
        ? save(
            [
              {
                ...state,
                pulls: state.pulls.map((pull) =>
                  pull === stored ? { ...stored, request: closed } : pull,
                ),
              },
            ],
            { status: 'ok', number: closed.number },
          )
        : { status: 'conflict' }
    }
    const base = branchOf(state, request.base.name)
    const head = branchOf(source.state, request.head.name)
    if (
      !base ||
      !head ||
      request.state !== 'open' ||
      base.headCommitId !== request.base.headCommitId ||
      head.headCommitId !== request.head.headCommitId
    )
      return { status: 'conflict' }
    if (base.protected) {
      if (!(await permitsProtectedPull(tx, request))) return { status: 'forbidden' }
    }
    const incoming = historyOf(source.state, head.headCommitId)
    if (!incoming || !dataOnly(incoming)) return { status: 'invalid' }
    const commits = combineHistory(state.commits, incoming)
    if (!commits) return { status: 'conflict' }
    const merged = mergePullRequest(
      request,
      base,
      head,
      subject,
      facts.at,
      new Map(commits.map((item) => [item.id, item])),
      { id: facts.id, message: request.title },
    )
    if (!merged) return { status: 'conflict' }
    return save(
      [
        {
          ...state,
          commits: merged.commit ? [...commits, merged.commit] : commits,
          branches: replaceBranch(merged.branch),
          pulls: state.pulls.map((pull) =>
            pull === stored ? { ...stored, request: merged.pullRequest } : pull,
          ),
        },
      ],
      { status: 'ok', commitId: merged.branch.headCommitId, number: request.number },
    )
  })
}

/** Evaluate the exact same review policy in a source transaction and the read projection. */
export async function permitsProtectedPull(reader: VersionReader, request: StoredPull['request']) {
  const decisions = await Promise.all(
    currentDecisions(request).map(async (review) => ({
      review,
      allowed:
        (await reader.access(request.base.repositoryId, review.actorId))?.canWrite &&
        (await reader.access(request.head.repositoryId, review.actorId))?.canRead,
    })),
  )
  return (
    decisions.some(({ review, allowed }) => allowed && review.verdict === 'approved') &&
    !decisions.some(({ review, allowed }) => allowed && review.verdict === 'changes-requested')
  )
}
