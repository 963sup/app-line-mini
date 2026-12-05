import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../../adapters/in/read-discussions.input.ts'
import { execute } from '../../application/queries/read-discussions.ts'
test('討論定位在來源庫的正整數編號', async () => {
  assert.throws(() => parse({ subject: 'u', repositoryId: 'r', number: -1 }))
  const reader = { categories: async () => [], list: async () => [], detail: async () => undefined }
  assert.deepEqual(await execute(reader, 1), { status: 'not-found' })
})
