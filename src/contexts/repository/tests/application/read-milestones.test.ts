import assert from 'node:assert/strict'
import test from 'node:test'
import { parse } from '../../adapters/in/manage-milestones.input.ts'
import { execute } from '../../application/queries/read-milestones.ts'
test('期限依真實日期驗證；清單依 Issue 定位', async () => {
  const input = {
    subject: 'u',
    repositoryId: 'r',
    id: crypto.randomUUID(),
    action: 'create',
    version: 0,
    title: '工作',
    dueOn: '2025-02-29',
  }
  assert.throws(() => parse(input))
  assert.equal(parse({ ...input, dueOn: '2024-02-29' }).action, 'create')
  assert.deepEqual(
    await execute(async (id) => {
      assert.equal(id, 'i')
      return []
    }, 'i'),
    { status: 'ok', milestones: [] },
  )
})
