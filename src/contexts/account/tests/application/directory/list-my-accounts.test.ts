import test from 'node:test'
import assert from 'node:assert/strict'
import { listMyAccounts } from '../../../application/queries/directory/list-my-accounts.ts'

void test('a removed account cannot be selected', async () => {
  const directory = (id: string) => Promise.resolve([{ id, kind: 'User' as const, name: '本人' }])
  assert.equal(
    (await listMyAccounts('a', { accountId: 'org' }, directory, () => Promise.resolve([]))).status,
    'forbidden',
  )
  assert.equal(
    (await listMyAccounts('a', { accountId: 'a' }, directory, () => Promise.resolve([]))).status,
    'ok',
  )
})
