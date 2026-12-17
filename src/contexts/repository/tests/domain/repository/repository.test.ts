import { repositoryAddress } from '../../../domain/location/address.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canDiscardInitialVersionHistory,
  commitToBranch,
  initialVersionState,
} from '../../../domain/repository/version-state.ts'
import {
  createRepository,
  repositoryReference,
  validRepositoryCreation,
} from '../../../domain/repository/repository.ts'
import type { RepositoryOwner } from '../../../domain/repository/repository.ts'

for (const kind of ['User', 'Organization'] as const) {
  void test(`a ${kind} account can own a repository`, () => {
    const creation = createRepository(
      { id: 'repo-1', name: ' Demo ', owner: { id: 'owner-1', kind } },
      'creator',
      1,
    )
    const repository = creation.repository
    assert.equal(creation.version.defaultBranch, 'main')
    assert.equal(creation.version.branches.length, 1)
    assert.equal(creation.version.branches[0].headCommitId, null)
    assert.deepEqual(creation.version.commits, [])
    assert.deepEqual(repository, { id: 'repo-1', name: 'Demo', owner: { id: 'owner-1', kind } })
  })
}

void test('an Enterprise account cannot own a repository', () => {
  assert.throws(
    () =>
      repositoryReference('repo-1', 'Demo', {
        id: 'enterprise-1',
        kind: 'Enterprise',
      } as unknown as RepositoryOwner),
    /must be a User or an Organization/,
  )
})

void test('repository ID, name and owner ID are required', () => {
  for (const [id, name, ownerId] of [
    [' ', 'Demo', 'owner'],
    ['repo', ' ', 'owner'],
    ['repo', 'Demo', ' '],
  ]) {
    assert.throws(() => repositoryReference(id, name, { id: ownerId, kind: 'User' }), /required/)
  }
})

void test('地址允許自由格式，只有明確傳入 null 才能清除', () => {
  assert.equal(repositoryAddress('  12 Main St, Apt 3  '), '12 Main St, Apt 3')
  assert.equal(repositoryAddress(null), null)
  for (const value of [undefined, ' ', 42, '路'.repeat(513)])
    assert.throws(() => repositoryAddress(value))
})

void test('only an untouched automatically provisioned empty root can be discarded', () => {
  const facts = { id: 'root', at: 1 }
  const result = commitToBranch(initialVersionState('repo', 'actor', 1)!, 'main', null, null, {
    ...facts,
    authorId: 'actor',
    message: 'Initialize versioned data',
  })
  assert.equal(result.status, 'ok')
  const explicit = result.state
  // Only historical data can contain the old automatic-creation marker.
  const initial = { ...explicit, creationOnly: true as const }
  assert.equal(initial.branches[0].headCommitId, initial.commits[0].id)
  assert.equal(initial.commits[0].authorId, 'actor')
  assert.equal(canDiscardInitialVersionHistory(initial), true)
  assert.equal(canDiscardInitialVersionHistory(explicit), false)
  assert.equal(canDiscardInitialVersionHistory({ ...initial, creationOnly: undefined }), false)
  assert.equal(canDiscardInitialVersionHistory({ ...initial, retiredBranches: ['old'] }), false)
  assert.equal(
    canDiscardInitialVersionHistory({
      ...initial,
      branches: [{ ...initial.branches[0], protected: true }],
    }),
    false,
  )
  assert.equal(initialVersionState('repo', '', facts.at), undefined)
})

void test('the first content commit creates one main HEAD with no parent or synthetic history', () => {
  const result = commitToBranch(
    initialVersionState('repo', 'actor', 1)!,
    'main',
    null,
    { resourceId: 'guide', content: 'hello' },
    { id: 'first', authorId: 'actor', at: 2, message: 'Write guide' },
  )
  assert.equal(result.status, 'ok')
  const initial = result.state
  assert.equal(initial.branches.length, 1)
  assert.equal(initial.branches[0].name, 'main')
  assert.equal(initial.branches[0].headCommitId, 'first')
  assert.equal(initial.commits.length, 1)
  assert.equal(initial.commits[0].parentId, null)
  assert.equal(initial.commits[0].message, 'Write guide')
  assert.deepEqual(initial.commits[0].snapshot, [
    {
      kind: 'data',
      resourceId: 'guide',
      sourceRepositoryId: 'repo',
      revisionId: 'first',
      content: 'hello',
    },
  ])
  assert.equal(canDiscardInitialVersionHistory(initial), false)
})

void test('initial branch exists without a commit and its identity survives the first push', () => {
  const state = initialVersionState('repo', 'creator', 1)!
  assert.equal(state.defaultBranch, 'main')
  assert.deepEqual(state.commits, [])
  assert.deepEqual(state.branches, [
    {
      name: 'main',
      repositoryId: 'repo',
      rootRepositoryId: 'repo',
      createdBy: 'creator',
      createdAt: 1,
      headCommitId: null,
    },
  ])
  assert.equal(canDiscardInitialVersionHistory(state), true)
  const result = commitToBranch(
    state,
    'main',
    null,
    { resourceId: 'guide', content: 'hello' },
    { id: 'first', authorId: 'writer', at: 2, message: 'First commit' },
  )
  assert.equal(result.status, 'ok')
  const first = result.state
  assert.equal(first.commits[0].authorId, 'writer')
  assert.equal(first.commits[0].parentId, null)
  assert.deepEqual(first.branches[0], { ...state.branches[0], headCommitId: 'first' })
  assert.equal(canDiscardInitialVersionHistory(first), false)
  assert.equal(
    commitToBranch(first, 'main', null, null, {
      id: 'second',
      authorId: 'writer',
      at: 3,
      message: 'Invalid root',
    }).status,
    'conflict',
  )
  const next = commitToBranch(
    first,
    'main',
    'first',
    { resourceId: 'guide', content: 'second' },
    { id: 'second', authorId: 'writer', at: 3, message: 'Second commit' },
  )
  assert.equal(next.status, 'ok')
  assert.equal(next.state.commits[1].parentId, 'first')
  assert.deepEqual(next.state.branches[0], { ...state.branches[0], headCommitId: 'second' })
})

void test('creation rejects absent or mismatched default branches and invalid history', () => {
  const creation = createRepository(
    { id: 'repo', name: 'Repo', owner: { id: 'actor', kind: 'User' } },
    'actor',
    1,
  )
  assert.equal(validRepositoryCreation(creation), true)
  for (const version of [
    { ...creation.version, branches: [] },
    { ...creation.version, defaultBranch: 'missing' },
    { ...creation.version, repositoryId: 'other' },
    {
      ...creation.version,
      branches: [{ ...creation.version.branches[0], headCommitId: 'missing' }],
    },
  ])
    assert.equal(validRepositoryCreation({ ...creation, version }), false)
  assert.equal(
    commitToBranch(
      creation.version,
      'main',
      null,
      { resourceId: 'missing', content: null },
      { id: 'first', authorId: 'actor', at: 2, message: 'delete' },
    ).status,
    'invalid',
  )
})
