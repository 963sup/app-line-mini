import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../../adapters/in/manage-labels.input.ts'
import { execute } from '../../application/queries/read-labels.ts'
test('查詢沿來源 Issue 範圍且標籤輸入拒絕無效顏色', async () => {
  assert.deepEqual(
    await execute(
      async (id) => {
        assert.deepEqual(id, { kind: 'issue', id: 'i' })
        return []
      },
      { kind: 'issue', id: 'i' },
    ),
    { status: 'ok', labels: [] },
  )
  assert.throws(() =>
    parse({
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
