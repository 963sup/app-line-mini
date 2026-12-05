import test from 'node:test'
import assert from 'node:assert/strict'
import { execute } from '../../application/commands/manage-issue-items.ts'

test('Project 透過自己的收錄 ID 解除關聯', async () => {
  const store = {
    async add(issueId: string) {
      assert.equal(issueId, 'source')
      return 'item'
    },
    async remove(itemId: string) {
      return itemId === 'item'
    },
  }
  assert.deepEqual(await execute({ action: 'add', issueId: 'source' }, store), {
    status: 'ok',
    itemId: 'item',
  })
  assert.equal((await execute({ action: 'remove', itemId: 'source' }, store)).status, 'not-found')
  assert.equal((await execute({ action: 'remove', itemId: 'item' }, store)).status, 'ok')
})
