import test from 'node:test'
import assert from 'node:assert/strict'
import { execute } from '../../application/queries/read-inbox.ts'
import { parse } from '../../adapters/in/set-notice-state.input.ts'
test('收件匣無事件時為空；狀態變更拒絕錯誤來源版本', async () => {
  assert.deepEqual(await execute(async () => []), { status: 'ok', notices: [] })
  assert.throws(() => parse({ subject: 'a', issueId: 'i', field: 'read', value: true, version: 0 }))
})
