import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReadDiscussionsInput } from '../../../contracts/operations/discussion/read-discussions.input.ts'
import { readDiscussions } from '../../../application/queries/discussion/read-discussions.ts'
test('討論定位在來源庫的正整數編號', async () => {
  assert.throws(() => parseReadDiscussionsInput({ subject: 'u', repositoryId: 'r', number: -1 }))
  const reader = { categories: async () => [], list: async () => [], detail: async () => undefined }
  assert.deepEqual(await readDiscussions(reader, 1), { status: 'not-found' })
})
