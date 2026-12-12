import assert from 'node:assert/strict'
import test from 'node:test'
import { toRepositoryOwner } from '../../../../../infrastructure/persistence/repository/repository/account-owner.ts'
import {
  initialVersionHistory,
  canDiscardInitialVersionHistory,
} from '../../../domain/repository/initial-version.ts'
import { createRepository, repositoryAddress } from '../../../domain/repository/repository.ts'

for (const kind of ['User', 'Organization'] as const) {
  test(`a ${kind} account can own a repository`, () => {
    const owner = toRepositoryOwner({ id: 'owner-1', name: 'Owner', kind })
    const repository = createRepository('repo-1', ' Demo ', owner)
    assert.deepEqual(repository, { id: 'repo-1', name: 'Demo', owner: { id: 'owner-1', kind } })
  })
}

test('an Enterprise account cannot own a repository', () => {
  assert.throws(
    () => toRepositoryOwner({ id: 'enterprise-1', name: 'Enterprise', kind: 'Enterprise' }),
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
  const initial = initialVersionHistory('repo', 'actor', facts, 'automatic')!
  assert.equal(initial.branches[0].headCommitId, initial.commits[0].id)
  assert.equal(initial.commits[0].authorId, 'actor')
  assert.equal(canDiscardInitialVersionHistory(initial), true)
  assert.equal(
    canDiscardInitialVersionHistory(initialVersionHistory('repo', 'actor', facts, 'explicit')!),
    false,
  )
  assert.equal(canDiscardInitialVersionHistory({ ...initial, creationOnly: undefined }), false)
  assert.equal(canDiscardInitialVersionHistory({ ...initial, retiredBranches: ['old'] }), false)
  assert.equal(
    canDiscardInitialVersionHistory({
      ...initial,
      branches: [{ ...initial.branches[0], protected: true }],
    }),
    false,
  )
  assert.equal(initialVersionHistory('repo', '', facts, 'automatic'), undefined)
})
