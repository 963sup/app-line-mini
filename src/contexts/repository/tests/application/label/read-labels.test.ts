import test from 'node:test'
import assert from 'node:assert/strict'
import { parseManageLabelsInput } from '../../../contracts/operations/label/manage-labels.input.ts'
import { readLabels } from '../../../application/queries/label/read-labels.ts'

void test('查詢沿來源 Issue 範圍且標籤輸入拒絕無效顏色', async () => {
  assert.deepEqual(
    await readLabels(
      (id) =>
        Promise.try(() => {
          assert.deepEqual(id, { kind: 'issue', id: 'i' })
          return []
        }),
      { kind: 'issue', id: 'i' },
    ),
    { status: 'ok', labels: [] },
  )
  assert.throws(() =>
    parseManageLabelsInput({
      action: 'create',
      subject: 'u',
      repositoryId: 'r',
      id: crypto.randomUUID(),
      name: 'x',
      color: 'bad',
      version: 0,
    }),
  )
})
