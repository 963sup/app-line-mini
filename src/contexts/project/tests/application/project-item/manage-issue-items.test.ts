import test from 'node:test'
import assert from 'node:assert/strict'
import { manageIssueItems } from '../../../application/commands/project-item/manage-issue-items.ts'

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
  assert.deepEqual(await manageIssueItems({ action: 'add', issueId: 'source' }, store), {
    status: 'ok',
    itemId: 'item',
  })
  assert.equal(
    (await manageIssueItems({ action: 'remove', itemId: 'source' }, store)).status,
    'not-found',
  )
  assert.equal((await manageIssueItems({ action: 'remove', itemId: 'item' }, store)).status, 'ok')
})
