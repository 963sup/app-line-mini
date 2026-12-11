import test from 'node:test'
import assert from 'node:assert/strict'
import { manageOwners } from '../../../application/commands/ownership/manage-owners.ts'
import type { OwnershipServices } from '../../../application/ports/out/ownership/manage-owners.ts'

test('ownership transfer needs an existing member and replaces the initiating Owner', async () => {
  const facts = { members: ['a', 'b'], directOwners: ['a'] }
  const services: OwnershipServices = {
    rename: async () => assert.fail(),
    remove: async () => assert.fail(),
    create: async () => assert.fail(),
    inspect: async () => assert.fail(),
    async change(_, __, ___, update) {
      const next = update(facts)
      if (!next) return { status: 'invalid' }
      assert.deepEqual(next.directOwners, ['b'])
      return { status: 'ok', version: 2 }
    },
  }
  for (const [userId, status] of [
    ['b', 'ok'],
    ['x', 'invalid'],
  ])
    assert.equal(
      (
        await manageOwners(
          'a',
          { accountId: 'org', action: 'transfer', expectedVersion: 1, userId },
          services,
        )
      ).status,
      status,
    )
})
