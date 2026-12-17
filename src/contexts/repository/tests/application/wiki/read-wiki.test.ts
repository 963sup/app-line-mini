import { sameWikiRename, sameWikiRevision } from '../../../domain/wiki/wiki.ts'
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

void test('初版重送綁定原始路徑，後續版可跨更名，收據必須出自同一作者', () => {
  const revision = { author: 'u', content: 'body', initialSlug: 'old' }
  assert.equal(sameWikiRevision(revision, 'u', 'body', 'new', 0), false)
  assert.equal(sameWikiRevision(revision, 'u', 'body', 'new', 1), true)
  assert.equal(sameWikiRevision(revision, 'other', 'body', 'old', 1), false)
  assert.equal(sameWikiRename({ author: 'u', from: 'old', to: 'new' }, 'u', 'old', 'new'), true)
  assert.equal(sameWikiRename({ author: 'u', from: 'old', to: 'new' }, 'u', 'new', 'old'), false)
})
