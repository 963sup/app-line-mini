import test from 'node:test'
import assert from 'node:assert/strict'
import { mayManageOwners } from '../../../../relationship/domain/relationship/ownership.ts'
import { changeOwnerEligibility } from '../../../application/commands/membership/change-owner-eligibility.ts'

void test('membership and direct Owner are both required; revocation keeps membership', async () => {
  const facts = { members: ['alice', 'bob'], directOwners: ['alice', 'former'] }
  assert.equal(mayManageOwners('alice', facts), true)
  for (const user of ['former', 'bob', 'guest']) assert.equal(mayManageOwners(user, facts), false)
  const scope = { accountId: 'org', userId: 'former', expectedVersion: 1 }
  for (const action of ['revoke-owner', 'remove-member', 'add-member'] as const) {
    const result = await changeOwnerEligibility('alice', { ...scope, action }, (subject, intent) =>
      Promise.try(() => {
        assert.equal(subject, 'alice')
        assert.deepEqual(intent, {
          ...scope,
          action: action === 'revoke-owner' ? 'remove' : action,
        })
        return { status: 'conflict' }
      }),
    )
    assert.deepEqual(result, { status: 'conflict' })
  }
})
