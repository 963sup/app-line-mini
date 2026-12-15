import test from 'node:test'
import assert from 'node:assert/strict'
import { manageIssueItems } from '../../../application/commands/project-item/manage-issue-items.ts'

void test('Project 透過自己的收錄 ID 解除關聯', async () => {
  const store = {
    add(issueId: string) {
      return Promise.try(() => {
        assert.equal(issueId, 'source')
        return 'item'
      })
    },
    remove(itemId: string) {
      return Promise.resolve(itemId === 'item')
    },
  }
  const access = { canManage: true, items: store }
  assert.deepEqual(
    await manageIssueItems({ action: 'add', issueId: 'other' }, { ...access, canManage: false }),
    { status: 'forbidden' },
  )
  assert.deepEqual(await manageIssueItems({ action: 'add', issueId: 'source' }, access), {
    status: 'ok',
    itemId: 'item',
  })
  assert.equal(
    (await manageIssueItems({ action: 'remove', itemId: 'source' }, access)).status,
    'not-found',
  )
  assert.equal((await manageIssueItems({ action: 'remove', itemId: 'item' }, access)).status, 'ok')
})
