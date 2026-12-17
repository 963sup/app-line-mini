import assert from 'node:assert/strict'
import test from 'node:test'
import { readAccount } from '../../../application/queries/directory/read-account.ts'

void test('拒絕後不查詢帳號；本人只取得帳號摘要', async () => {
  const actor = { subject: 'owner' }
  const account = { id: 'owner', createdAt: '2026-01-01T00:00:00.000Z' }
  let reads = 0
  const access = {
    canRead: (principal: string, id: string) => principal === id,
    find: (id: string) =>
      Promise.try(() => {
        reads++
        assert.equal(id, account.id)
        return { ...account, displayName: 'private field' }
      }),
  }
  assert.deepEqual(await readAccount(actor, { accountId: 'another' }, access), {
    status: 'forbidden',
  })
  assert.equal(reads, 0)
  assert.deepEqual(await readAccount(actor, {}, access), { status: 'ok', account })
  assert.equal(reads, 1)
})
