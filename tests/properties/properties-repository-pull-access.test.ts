import { expect, it, vi } from 'vitest'
import { readVersionControl } from '../../src/contexts/collaboration/application/repository-read-version-control.query.ts'
import { manageVersionControl } from '../../src/contexts/collaboration/application/repository-manage-version-control.command.ts'
import type {
  StoredPull,
  VersionState,
} from '../../src/contexts/collaboration/domain/repository-version-state.aggregate.ts'
import type {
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

function attempt() {
  const facts = { canWriteBase: true, canReadHead: true, authorOwns: true, generation: 5 }
  const reader: VersionReader = {
    access: (id, actor) =>
      Promise.resolve({
        ownerId: id === 'base' ? 'base-owner' : 'author',
        ownerGeneration: id === 'base' ? 2 : facts.generation,
        archived: false,
        canRead: id !== 'fork' || actor !== 'reviewer' || facts.canReadHead,
        canWrite:
          id === 'base' && (actor === 'manager' || (actor === 'reviewer' && facts.canWriteBase)),
        owner: id === 'fork' && actor === 'author' && facts.authorOwns,
      }),
    state: (id) => Promise.resolve(id === 'base' ? current : fork),
    forks: () => Promise.resolve([]),
  }
  const save = vi.fn(() => Promise.resolve(true))
  const view = () => readVersionControl(scope.subject, scope, { read: (work) => work(reader) }, 5)
  const merge = (receipt?: VersionReceipt) =>
    manageVersionControl(
      scope.subject,
      { ...scope, action: 'merge-pull', number: 1, requestId: 'request' },
      { write: (work) => work({ ...reader, receipt: () => Promise.resolve(receipt), save }) },
      { id: 'merge', at: 5, fingerprint: 'intent' },
    )
  return { facts, save, view, merge }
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
