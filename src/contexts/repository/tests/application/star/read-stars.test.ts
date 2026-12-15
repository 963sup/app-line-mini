import assert from 'node:assert/strict'
import test from 'node:test'
import { readStars } from '../../../application/queries/star/read-stars.ts'
test('不可讀庫隱藏星數，本人清單依目前來源授權回傳', async () => {
  const reader = { list: async () => [], summary: async () => undefined }
  assert.deepEqual(await readStars(undefined, reader), { status: 'ok', repositories: [] })
  assert.deepEqual(await readStars('private', reader), { status: 'not-found' })
})
