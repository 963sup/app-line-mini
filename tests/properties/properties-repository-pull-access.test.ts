import { expect, it, vi } from 'vitest'
import { readVersionControl } from '../../src/contexts/collaboration/application/repository-read-version-control.query.ts'
import { manageVersionControl } from '../../src/contexts/collaboration/application/repository-manage-version-control.command.ts'
import type {
  StoredPull,
  VersionState,
} from '../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts'
import type {
  VersionCommand,
  VersionReader,
  VersionReceipt,
} from '../../src/contexts/collaboration/ports/outbound/repository-store.out-port.ts'

const scope = { subject: 'manager', ownerId: 'base-owner', repositoryId: 'base' }
const base = { repositoryId: 'base', name: 'main', headCommitId: 'a' }
const head = { repositoryId: 'fork', name: 'feature', headCommitId: 'b' }
const pull: StoredPull = {
  baseOwnerId: 'base-owner',
  baseGeneration: 2,
  headOwnerId: 'author',
  headGeneration: 5,
  request: {
    id: 'pr',
    number: 1,
    repositoryId: 'base',
    rootRepositoryId: 'base',
    title: 'Proposal',
    authorId: 'author',
    createdAt: 3,
    state: 'open',
    base,
    head,
    reviews: [
      {
        id: 'review',
        actorId: 'reviewer',
        headCommitId: 'b',
        baseCommitId: 'a',
        verdict: 'approved',
        body: '',
        submittedAt: 4,
      },
    ],
  },
}
const branch = { rootRepositoryId: 'base', createdBy: 'author', createdAt: 0 }
const first = {
  id: 'a',
  repositoryId: 'base',
  rootRepositoryId: 'base',
  parentId: null,
  authorId: 'manager',
  committedAt: 1,
  message: 'first',
  snapshot: [],
}
const current: VersionState = {
  repositoryId: 'base',
  defaultBranch: 'main',
  branches: [{ ...branch, ...base, protected: true }],
  commits: [first],
  pulls: [pull],
}
const fork: VersionState = {
  repositoryId: 'fork',
  defaultBranch: 'feature',
  branches: [{ ...branch, ...head }],
  commits: [
    first,
    {
      ...first,
      id: 'b',
      repositoryId: 'fork',
      authorId: 'author',
      parentId: 'a',
      committedAt: 2,
      message: 'next',
    },
  ],
  pulls: [],
}

function attempt(ownsBoth = false, baseState = current) {
  const facts = {
    features: {} as Record<string, boolean>,
    collaborator: false,
    canWriteBase: true,
    canReadHead: true,
    authorOwns: true,
    generation: 5,
  }
  const reader: VersionReader = {
    access: (id, actor) =>
      Promise.resolve({
        collaborator: facts.collaborator,
        features: id === 'base' ? facts.features : {},
        ownerId: id === 'base' ? 'base-owner' : 'author',
        ownerGeneration: id === 'base' ? 2 : facts.generation,
        archived: false,
        canRead: id !== 'fork' || actor !== 'reviewer' || facts.canReadHead,
        canWrite:
          (ownsBoth && actor === 'manager') ||
          (id === 'base' && (actor === 'manager' || (actor === 'reviewer' && facts.canWriteBase))),
        owner:
          (ownsBoth && actor === 'manager') ||
          (id === 'fork' && actor === 'author' && facts.authorOwns),
      }),
    state: (id) => Promise.resolve(id === 'base' ? baseState : fork),
    forks: () => Promise.resolve([]),
  }
  const save = vi.fn((_plan: unknown) => Promise.resolve(true))
  const view = () => readVersionControl(scope.subject, scope, { read: (work) => work(reader) }, 5)
  const mutate = (command: VersionCommand, receipt?: VersionReceipt) =>
    manageVersionControl(
      scope.subject,
      command,
      {
        write: (work) =>
          work({
            ...reader,
            lastWorkNumber: () => Promise.resolve(7),
            receipt: () => Promise.resolve(receipt),
            save,
          }),
      },
      { id: 'merge', at: 5, fingerprint: 'intent' },
    )
  const merge = (receipt?: VersionReceipt) =>
    mutate({ ...scope, action: 'merge-pull', number: 1, requestId: 'request' }, receipt)
  return { facts, save, view, merge, mutate }
}

it('projects a qualified review and commits the protected merge, receipt and event together', async () => {
  const { view, merge, save } = attempt()
  expect(await view()).toMatchObject({ status: 'ok', pulls: [{ mergeable: true }] })
  const result = { status: 'ok', number: 1, commitId: 'b' }
  expect(await merge()).toEqual(result)
  expect(save).toHaveBeenCalledOnce()
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      states: [
        expect.objectContaining({ branches: [expect.objectContaining({ headCommitId: 'b' })] }),
      ],
      receipt: { ownerId: scope.ownerId, ownerGeneration: 2, fingerprint: 'intent', result },
      event: expect.objectContaining({ type: 'pull.merged', resourceId: 'pr' }),
    }),
  )
})

it.each(['canReadHead', 'canWriteBase', 'authorOwns'] as const)(
  'rechecks %s even after showing a mergeable proposal',
  async (right) => {
    const { facts, view, merge, save } = attempt()
    expect(await view()).toMatchObject({ pulls: [{ mergeable: true }] })
    facts[right] = false
    expect(await merge()).toEqual({ status: 'forbidden' })
    expect(await view()).toMatchObject({ pulls: [{ mergeable: false }] })
    expect(save).not.toHaveBeenCalled()
  },
)

it('hides a returned fork and refuses to disclose a receipt from the previous generation', async () => {
  const { facts, view, merge, save } = attempt()
  const receipt = {
    ownerId: scope.ownerId,
    ownerGeneration: 2,
    fingerprint: 'intent',
    result: { status: 'ok' as const, number: 1, commitId: 'b' },
  }
  expect(await merge(receipt)).toEqual(receipt.result)
  facts.generation += 2
  expect(await view()).toMatchObject({ status: 'ok', pulls: [] })
  expect(await merge(receipt)).toEqual({ status: 'forbidden' })
  expect(save).not.toHaveBeenCalled()
})

it('updates the independently owned source and pins both pull heads with the same atomic receipt', async () => {
  const advanced = {
    ...current,
    branches: [{ ...current.branches[0], headCommitId: 'c' }],
    commits: [first, { ...first, id: 'c', parentId: 'a', committedAt: 3 }],
  }
  const { facts, mutate, save } = attempt(true, advanced)
  const input = {
    ...scope,
    action: 'update-pull-branch' as const,
    number: 1,
    requestId: 'request',
    expectedRevision: 1,
    expectedHeadCommitId: 'b',
  }
  const denied = attempt(true, {
    ...advanced,
    pulls: [{ ...pull, request: { ...pull.request, maintainerCanModify: false } }],
  })
  expect(await denied.mutate({ ...input, expectedBaseCommitId: 'c' })).toEqual({
    status: 'forbidden',
  })
  expect(denied.save).not.toHaveBeenCalled()
  facts.features.updateBranch = false
  expect(await mutate({ ...input, expectedBaseCommitId: 'c' })).toEqual({ status: 'forbidden' })
  facts.features.updateBranch = true
  expect(await mutate({ ...input, expectedBaseCommitId: 'a' })).toEqual({ status: 'conflict' })
  expect(save).not.toHaveBeenCalled()
  const result = { status: 'ok', number: 1, commitId: 'merge' }
  expect(await mutate({ ...input, expectedBaseCommitId: 'c' })).toEqual(result)
  expect(save).toHaveBeenCalledOnce()
  expect(save.mock.lastCall?.[0]).toMatchObject({
    states: [
      {
        repositoryId: 'base',
        branches: advanced.branches,
        pulls: [
          {
            request: {
              revision: 2,
              base: { ...base, headCommitId: 'c' },
              head: { ...head, headCommitId: 'merge' },
            },
          },
        ],
      },
      {
        repositoryId: 'fork',
        branches: [{ headCommitId: 'merge' }],
        commits: expect.arrayContaining([
          expect.objectContaining({ id: 'merge', parentIds: ['b', 'c'] }),
        ]),
      },
    ],
    receipt: { ownerId: scope.ownerId, ownerGeneration: 2, fingerprint: 'intent', result },
  })
})

it('reserves the next shared number with the pull and receipt and does not advance on replay', async () => {
  const { facts, save, mutate } = attempt(true, { ...current, pulls: [] })
  const command = {
    ...scope,
    action: 'create-pull' as const,
    baseBranch: 'main',
    expectedBaseCommitId: 'a',
    headRepositoryId: 'fork',
    headOwnerId: 'author',
    headBranch: 'feature',
    expectedHeadCommitId: 'b',
    title: 'Shared work',
    requestId: 'create',
  }
  const result = { status: 'ok' as const, number: 8 }
  const receipt = { ownerId: scope.ownerId, ownerGeneration: 2, fingerprint: 'intent', result }
  facts.features.pullRequests = false
  expect(await mutate(command)).toEqual({ status: 'forbidden' })
  expect(save).not.toHaveBeenCalled()
  facts.features.pullRequests = true
  facts.features.externalProposals = false
  expect(await mutate(command)).toEqual({ status: 'forbidden' })
  expect(save).not.toHaveBeenCalled()
  facts.collaborator = true
  expect(await mutate(command)).toEqual(result)
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ allocatedNumber: 8, receipt }))
  expect(await mutate(command, receipt)).toEqual(result)
  expect(save).toHaveBeenCalledOnce()
})
it('keeps history while refusing disabled publication and derived copies', async () => {
  const { facts, view, merge, mutate, save } = attempt(true)
  facts.features = { mergeCommit: false, forking: false }
  expect(await view()).toMatchObject({ canFork: false, canManage: true })
  expect(await view()).toMatchObject({ status: 'ok', pulls: [{ mergeable: false }] })
  expect(await merge()).toEqual({ status: 'forbidden' })
  expect(
    await mutate({
      ...scope,
      action: 'fork',
      branch: 'main',
      expectedHeadCommitId: 'a',
      name: 'copy',
      requestId: 'copy',
    }),
  ).toEqual({ status: 'forbidden' })
  expect(save).not.toHaveBeenCalled()
})
