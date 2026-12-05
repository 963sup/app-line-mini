import test from 'node:test'
import assert from 'node:assert/strict'
import { parse } from '../../adapters/in/read-wiki.input.ts'
import { execute } from '../../application/queries/read-wiki.ts'
test('Wiki 依正規路徑及版本讀取；版本必須有對應頁面', async () => {
  assert.equal(parse({ subject: 'u', repositoryId: 'r', slug: 'Doc-One' }).slug, 'doc-one')
  assert.throws(() => parse({ subject: 'u', repositoryId: 'r', version: 1 }))
  assert.throws(() => parse({ subject: 'u', repositoryId: 'r', slug: '../wiki' }))
  assert.deepEqual(
    await execute({ list: async () => [], revision: async () => undefined }, 'missing', 2),
    { status: 'not-found' },
  )
})
