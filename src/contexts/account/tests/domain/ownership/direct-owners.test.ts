import assert from 'node:assert/strict'
import test from 'node:test'
import { changeDirectOwners, preservesOwner } from '../../../domain/ownership/ownership.ts'

test('直接 Owner 異動維持成員身分、移轉對象與最後 Owner 的語意', () => {
  const facts = { members: ['a', 'b', 'c'], directOwners: ['a', 'c'] }
  assert.equal(changeDirectOwners(facts, 'grant', 'a', 'unknown'), null)
  assert.deepEqual(changeDirectOwners(facts, 'grant', 'a', 'a'), facts)
  assert.deepEqual(changeDirectOwners(facts, 'transfer', 'a', 'b'), {
    members: facts.members,
    directOwners: ['c', 'b'],
  })
  assert.deepEqual(changeDirectOwners(facts, 'remove', 'a', 'c')?.directOwners, ['a'])
  const remaining = changeDirectOwners({ members: ['a'], directOwners: ['a'] }, 'remove', 'a', 'a')
  assert.ok(remaining)
  assert.equal(preservesOwner(remaining), false)
  assert.deepEqual(facts.directOwners, ['a', 'c'])
})
