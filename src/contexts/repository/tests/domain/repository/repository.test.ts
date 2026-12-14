import assert from 'node:assert/strict'
import test from 'node:test'
import {
  initialVersionState,
  initialVersionHistory,
  canDiscardInitialVersionHistory,
} from '../../../domain/repository/initial-version.ts'
import {
  createRepository,
  repositoryAddress,
  type RepositoryOwner,
} from '../../../domain/repository/repository.ts'

for (const kind of ['User', 'Organization'] as const) {
  test(`a ${kind} account can own a repository`, () => {
    const repository = createRepository('repo-1', ' Demo ', { id: 'owner-1', kind })
    assert.deepEqual(repository, { id: 'repo-1', name: 'Demo', owner: { id: 'owner-1', kind } })
  })
}

test('an Enterprise account cannot own a repository', () => {
  assert.throws(
    () =>
      createRepository('repo-1', 'Demo', {
        id: 'enterprise-1',
        kind: 'Enterprise',
      } as unknown as RepositoryOwner),
    /must be a User or an Organization/,
  )
})

test('repository ID, name and owner ID are required', () => {
  for (const [id, name, ownerId] of [
    [' ', 'Demo', 'owner'],
    ['repo', ' ', 'owner'],
    ['repo', 'Demo', ' '],
  ]) {
    assert.throws(() => createRepository(id, name, { id: ownerId, kind: 'User' }), /required/)
  }
})

test('地址允許自由格式，只有明確傳入 null 才能清除', () => {
  assert.equal(repositoryAddress('  12 Main St, Apt 3  '), '12 Main St, Apt 3')
  assert.equal(repositoryAddress(null), null)
  for (const value of [undefined, ' ', 42, '路'.repeat(513)])
    assert.throws(() => repositoryAddress(value))
})

test('only an untouched automatically provisioned empty root can be discarded', () => {
  const facts = { id: 'root', at: 1 }
  const explicit = initialVersionHistory('repo', 'actor', facts)!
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
  assert.equal(initialVersionHistory('repo', '', facts), undefined)
})

test('the first content commit creates one main HEAD with no parent or synthetic history', () => {
  const initial = initialVersionHistory(
    'repo',
    'actor',
    { id: 'first', at: 2 },
    {
      resourceId: 'guide',
      content: 'hello',
      message: 'Write guide',
    },
  )!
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

test('initial branch exists without a commit and its identity survives the first push', () => {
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
  const first = initialVersionHistory(
    'repo',
    'writer',
    { id: 'first', at: 2 },
    { resourceId: 'guide', content: 'hello', message: 'First commit' },
    state.branches[0],
  )!
  assert.equal(first.commits[0].authorId, 'writer')
  assert.equal(first.commits[0].parentId, null)
  assert.deepEqual(first.branches[0], { ...state.branches[0], headCommitId: 'first' })
  assert.equal(canDiscardInitialVersionHistory(first), false)
  assert.equal(
    initialVersionHistory('repo', 'writer', { id: 'second', at: 3 }, undefined, first.branches[0]),
    undefined,
  )
})
