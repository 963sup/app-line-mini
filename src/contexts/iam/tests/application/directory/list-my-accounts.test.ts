import test from 'node:test'
import assert from 'node:assert/strict'
import { listMyAccounts } from '../../../application/queries/directory/list-my-accounts.ts'
import type { AccountDirectory } from '../../../application/ports/out/directory/list-my-accounts.ts'

const directory: AccountDirectory = {
  personalAccount: () => Promise.resolve({ displayName: '本人' }),
  memberships: () =>
    Promise.resolve([
      {
        id: 'org',
        name: 'Organization',
        kind: 'Organization',
        enterpriseId: 'enterprise',
        memberId: 'a',
      },
      { id: 'enterprise', name: 'Enterprise', kind: 'Enterprise', memberId: 'revoked' },
    ]),
  canEnterAccount: (subject, member) => subject === member,
  listTeams: () => assert.fail('an unauthorized or personal selection cannot read teams'),
}

void test('a removed account cannot be selected or disclosed via affiliations', async () => {
  assert.deepEqual(await listMyAccounts('a', { accountId: 'enterprise' }, directory), {
    status: 'forbidden',
  })
  assert.deepEqual(await listMyAccounts('a', { accountId: 'a' }, directory), {
    status: 'ok',
    accounts: [
      { id: 'a', kind: 'User', name: '本人' },
      { id: 'org', kind: 'Organization', name: 'Organization' },
    ],
    teams: [],
  })
})

void test('only current affiliations and teams of the selected account are exposed', async () => {
  const selected: AccountDirectory = {
    ...directory,
    canEnterAccount: () => true,
    listTeams: (subject, account) => {
      assert.deepEqual([subject, account], ['a', 'org'])
      return Promise.resolve([{ id: 't', name: 'Team', ownerAccountId: 'org' }])
    },
  }
  const result = await listMyAccounts('a', { accountId: 'org', teamId: 't' }, selected)
  assert.equal(result.status, 'ok')
  assert.deepEqual(result.accounts[1], {
    id: 'org',
    name: 'Organization',
    kind: 'Organization',
    enterpriseId: 'enterprise',
  })
  assert.deepEqual(result.teams, [{ id: 't', name: 'Team', ownerAccountId: 'org' }])
  assert.deepEqual(await listMyAccounts('a', { accountId: 'org', teamId: 'old' }, selected), {
    status: 'forbidden',
  })
})

void test('a missing personal profile cannot disclose memberships', async () => {
  assert.deepEqual(
    await listMyAccounts(
      'a',
      {},
      {
        ...directory,
        personalAccount: () => Promise.resolve(null),
        memberships: () => assert.fail('no profile'),
      },
    ),
    { status: 'ok', accounts: [], teams: [] },
  )
})
