import test from 'node:test'
import assert from 'node:assert/strict'
import { changeTeamMembership } from '../../../application/commands/membership/change-team-membership.ts'

void test('拒絕將帳戶外的使用者加入團隊', async () => {
  const result = await changeTeamMembership(
    'owner',
    { action: 'grant', accountId: 'org', expectedVersion: 2, teamId: 'team', userId: 'other' },
    {
      read: () =>
        Promise.resolve({
          version: 2,
          members: ['owner'],
          directOwners: ['owner'],
          teams: [{ id: 'team', name: '研發', ownerAccountId: 'org', members: [] }],
        }),
      save: () => Promise.try(() => assert.fail('未授權的變更不可寫入')),
    },
  )
  assert.equal(result.status, 'invalid')
})

void test('團隊版本用盡時不得寫入成員異動', async () => {
  const version = Number.MAX_SAFE_INTEGER
  const result = await changeTeamMembership(
    'owner',
    {
      action: 'grant',
      accountId: 'org',
      expectedVersion: version,
      teamId: 'team',
      userId: 'other',
    },
    {
      read: () =>
        Promise.resolve({
          version,
          members: ['owner', 'other'],
          directOwners: ['owner'],
          teams: [{ id: 'team', name: '研發', ownerAccountId: 'org', members: [] }],
        }),
      save: () => Promise.try(() => assert.fail('不得寫入無法重讀的版本')),
    },
  )
  assert.equal(result.status, 'conflict')
})
