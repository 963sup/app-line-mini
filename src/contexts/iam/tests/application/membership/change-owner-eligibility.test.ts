import test from 'node:test'
import assert from 'node:assert/strict'
import { mayManageOwners } from '../../../domain/authorization/effective-owner.ts'
import { changeOwnerEligibility } from '../../../application/commands/membership/change-owner-eligibility.ts'

test('membership and direct Owner are both required; revocation keeps membership', async () => {
  const facts = { members: ['alice', 'bob'], directOwners: ['alice', 'former'] }
  assert.equal(mayManageOwners('alice', facts), true)
  for (const user of ['former', 'bob', 'guest']) assert.equal(mayManageOwners(user, facts), false)
  await changeOwnerEligibility(
    'alice',
    { accountId: 'org', action: 'revoke-owner', userId: 'former', expectedVersion: 1 },
    async (_, __, ___, update) => {
      assert.deepEqual(update(facts), { members: facts.members, directOwners: ['alice'] })
      return { status: 'ok', version: 2 }
    },
  )
})
