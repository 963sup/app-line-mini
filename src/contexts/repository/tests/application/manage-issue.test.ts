import test from 'node:test'
import assert from 'node:assert/strict'
import { execute } from '../../application/commands/manage-issue.ts'
import { parse } from '../../adapters/in/manage-issue.input.ts'
import type { Port } from '../../application/ports/out/manage-issue.ts'

test('成員可開 Issue，只有有效 Owner 可變更狀態及指派有來源資格的人', async () => {
  const store: Port = {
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
    async change() {
      assert.fail('拒絕的命令不得寫入')
    },
  }
  const member = { canManage: false, canAssignTo: () => false }
  assert.equal(
    (await execute({ action: 'create', title: 'Issue', requestId: 'r' }, member, store)).status,
    'ok',
  )
  assert.equal(
    (
      await execute(
        { action: 'close', id: 'issue', expectedVersion: 1, reason: 'completed' },
        member,
        store,
      )
    ).status,
    'forbidden',
  )
  assert.equal(
    (
      await execute(
        { action: 'assign', id: 'issue', expectedVersion: 1, assigneeId: 'outsider' },
        { ...member, canManage: true },
        store,
      )
    ).status,
    'invalid',
  )
  assert.throws(() =>
    parse({ repositoryId: 'repo', id: 'issue', action: 'close', expectedVersion: 0 }),
  )
})
