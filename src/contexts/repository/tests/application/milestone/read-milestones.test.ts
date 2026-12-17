import assert from 'node:assert/strict'
import test from 'node:test'
import { parseManageMilestonesInput } from '../../../contracts/operations/milestone/manage-milestones.input.ts'
import { readMilestones } from '../../../application/queries/milestone/read-milestones.ts'

void test('期限依真實日期驗證；清單依 Issue 定位', async () => {
  const input = {
    subject: 'u',
    repositoryId: 'r',
    id: crypto.randomUUID(),
    action: 'create',
    version: 0,
    title: '工作',
    dueOn: '2025-02-29',
  }
  assert.throws(() => parseManageMilestonesInput(input))
  assert.equal(parseManageMilestonesInput({ ...input, dueOn: '2024-02-29' }).action, 'create')
  assert.deepEqual(
    await readMilestones(
      (id) =>
        Promise.try(() => {
          assert.equal(id, 'i')
          return []
        }),
      'i',
    ),
    { status: 'ok', milestones: [] },
  )
})
