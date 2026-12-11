import { createBranch } from '../../../domain/branches/branch.ts'
import {
  createCommit,
  compareCommits,
  isAncestor,
  type Commit,
  type SnapshotEntry,
} from '../../../domain/commits/commit.ts'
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
import { repositoryName } from '../../../domain/repository/repository.ts'

/** MVP caps bound the single transactional history document and reads; no silent pruning. */
export function withinVersionLimits(state: VersionState): boolean {
  return (
    state.branches.length <= 12 &&
    state.commits.length <= 64 &&
    state.pulls.length <= 32 &&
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
  if (!head || !isAncestor(map, head.rootRepositoryId, headId, headId)) return
  const history: Commit[] = []
  let cursor: Commit | undefined = head
  while (cursor) {
    history.push(cursor)
    cursor = cursor.parentId ? map.get(cursor.parentId) : undefined
  }
  return history.reverse()
}

/** Existing copied commits must be identical; otherwise the identity is invalid. */
function combineHistory(base: Commit[], incoming: Commit[]): Commit[] | undefined {
  const map = new Map(base.map((commit) => [commit.id, commit]))
  for (const commit of incoming) {
    const existing = map.get(commit.id)
    if (
      existing &&
      (existing.repositoryId !== commit.repositoryId ||
        existing.parentId !== commit.parentId ||
        existing.rootRepositoryId !== commit.rootRepositoryId ||
        existing.authorId !== commit.authorId ||
        existing.committedAt !== commit.committedAt ||
        existing.message !== commit.message ||
        compareCommits(existing, commit)?.length !== 0 ||
        existing.snapshot.some(
          (entry, index) =>
            entry.kind === 'data' &&
            (commit.snapshot[index]?.kind !== 'data' ||
              commit.snapshot[index].content !== entry.content),
        ))
    )
      return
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
    if (input.action === 'fork' && !access.owner) return { status: 'forbidden' }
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
      input.action === 'merge-pull' || input.action === 'close-pull'
        ? state?.pulls.find((pull) => pull.request.number === input.number)
        : undefined
    if ((input.action === 'merge-pull' || input.action === 'close-pull') && !stored)
      return { status: 'not-found' }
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
        input.action === 'fork' &&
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
    ): Promise<VersionResult> => {
      if (!states.every(withinVersionLimits)) return { status: 'limit' }
      const ok = await tx.save({
        states,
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
    if (input.action === 'initialize') {
      if (state) return { status: 'conflict' }
      const commit = createCommit(
        {
          id: facts.id,
          repositoryId: input.repositoryId,
          rootRepositoryId: input.repositoryId,
          authorId: subject,
          committedAt: facts.at,
          message: 'Initialize versioned data',
          snapshot: [],
        },
        null,
      )
      if (!commit) return { status: 'invalid' }
      const branch = createBranch(
        {
          repositoryId: input.repositoryId,
          rootRepositoryId: input.repositoryId,
          name: 'main',
          createdBy: subject,
          createdAt: facts.at,
        },
        commit,
      )
      if (!branch) return { status: 'invalid' }
      return save(
        [
          {
            repositoryId: input.repositoryId,
            defaultBranch: branch.name,
            branches: [branch],
            commits: [commit],
            pulls: [],
          },
        ],
        { status: 'ok', commitId: commit.id },
      )
    }
    if (!state) return { status: 'not-found' }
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
        if (branchOf(state, input.name)) return { status: 'conflict' }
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
      if (!branch || branch.headCommitId !== input.expectedHeadCommitId)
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
        request,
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
    )
    if (!merged) return { status: 'conflict' }
    return save(
      [
        {
          ...state,
          commits,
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
