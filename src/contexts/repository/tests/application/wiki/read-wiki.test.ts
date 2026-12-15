import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReadWikiInput } from '../../../contracts/operations/wiki/read-wiki.input.ts'
import { readWiki } from '../../../application/queries/wiki/read-wiki.ts'

void test('Wiki 依正規路徑及版本讀取；版本必須有對應頁面', async () => {
  assert.equal(
    parseReadWikiInput({ subject: 'u', repositoryId: 'r', slug: 'Doc-One' }).slug,
    'doc-one',
  )
  assert.throws(() => parseReadWikiInput({ subject: 'u', repositoryId: 'r', version: 1 }))
  assert.throws(() => parseReadWikiInput({ subject: 'u', repositoryId: 'r', slug: '../wiki' }))
  assert.deepEqual(
    await readWiki(
      { list: () => Promise.resolve([]), revision: () => Promise.resolve(undefined) },
      'missing',
      2,
    ),
    { status: 'not-found' },
  )
})
