import test from 'node:test'
import assert from 'node:assert/strict'
import { listMyAccounts } from '../../../application/queries/directory/list-my-accounts.ts'

test('a removed account cannot be selected', async () => {
  const directory = async (id: string) => [{ id, kind: 'User' as const, name: '本人' }]
  assert.equal(
    (await listMyAccounts('a', { accountId: 'org' }, directory, async () => [])).status,
    'forbidden',
  )
  assert.equal(
    (await listMyAccounts('a', { accountId: 'a' }, directory, async () => [])).status,
    'ok',
  )
})
