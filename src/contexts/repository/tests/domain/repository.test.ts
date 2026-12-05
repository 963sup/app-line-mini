import assert from 'node:assert/strict'
import test from 'node:test'
import { toRepositoryOwner } from '../../adapters/out/account-owner.ts'
import { createRepository } from '../../domain/repository.ts'

for (const kind of ['User', 'Organization'] as const) {
  test(`a ${kind} account can own a repository`, () => {
    const owner = toRepositoryOwner({ id: 'owner-1', name: 'Owner', kind })
    const repository = createRepository('repo-1', ' Demo ', owner)
    assert.deepEqual(repository, { id: 'repo-1', name: 'Demo', owner: { id: 'owner-1', kind } })
  })
}

test('an Enterprise account cannot own a repository', () => {
  assert.throws(() => toRepositoryOwner({ id: 'enterprise-1', name: 'Enterprise', kind: 'Enterprise' }),
    /must be a User or an Organization/)
})

test('repository ID, name and owner ID are required', () => {
  for (const [id, name, ownerId] of [[' ', 'Demo', 'owner'], ['repo', ' ', 'owner'], ['repo', 'Demo', ' ']]) {
    assert.throws(() => createRepository(id, name, { id: ownerId, kind: 'User' }), /required/)
  }
})
