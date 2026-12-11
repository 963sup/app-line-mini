import test from 'node:test'
import assert from 'node:assert/strict'
import { manageIssue } from '../../../application/commands/issue/manage-issue.ts'
import { parseManageIssueInput } from '../../../contracts/operations/issue/manage-issue.input.ts'
import type { ManageIssue } from '../../../application/ports/out/issue/manage-issue.ts'

test('成員可開 Issue，只有有效 Owner 可變更狀態及指派有來源資格的人', async () => {
  const store: ManageIssue = {
    async create() {
      return {
        id: 'issue',
        repositoryId: 'repo',
        number: 1,
        title: 'Issue',
        assigneeId: null,
        closeReason: null,
        version: 1,
      }
    },
    async comment() {
      assert.fail('未預期的留言')
    },
    async reviseComment() {
      assert.fail('未預期的留言修訂')
    },
    async change() {
      assert.fail('拒絕的命令不得寫入')
    },
  }
  const member = { canManage: false, canAssignTo: () => false }
  assert.equal(
    (await manageIssue({ action: 'create', title: 'Issue', requestId: 'r' }, member, store)).status,
    'ok',
  )
  assert.equal(
    (
      await manageIssue(
        { action: 'close', id: 'issue', expectedVersion: 1, reason: 'completed' },
        member,
        store,
      )
    ).status,
    'forbidden',
  )
  assert.equal(
    (
      await manageIssue(
        { action: 'assign', id: 'issue', expectedVersion: 1, assigneeId: 'outsider' },
        { ...member, canManage: true },
        store,
      )
    ).status,
    'invalid',
  )
  assert.throws(() =>
    parseManageIssueInput(
      { state: 'closed', expectedVersion: 0 },
      { ownerId: 'owner', repositoryId: 'repo', issueNumber: '1' },
    ),
  )
})
