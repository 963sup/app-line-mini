import test from 'node:test'
import * as v from 'valibot'
import { contract } from '../../../contracts/operations/discussion/read-discussions.contract.ts'
import assert from 'node:assert/strict'
import { readDiscussions } from '../../../application/queries/discussion/read-discussions.ts'

void test('討論定位在來源庫的正整數編號', async () => {
  assert.throws(() => v.parse(contract.input, { subject: 'u', repositoryId: 'r', number: -1 }))
  const reader = {
    categories: () => Promise.resolve([]),
    list: () => Promise.resolve([]),
    detail: () => Promise.resolve(undefined),
  }
  assert.deepEqual(await readDiscussions(reader, 1), { status: 'not-found' })
})

/** 正式輸出驗證不得丟失已儲存的中繼資料，也不得要求舊資料補造。 */
void test('討論詳情保留來源作者及時間並相容歷史留言', () => {
  const detail = {
    id: 'd',
    number: 1,
    title: 'question',
    categoryId: 'q',
    closed: false,
    version: 1,
    body: 'body',
    question: true,
    answerId: null,
    issueNumbers: [],
    comments: [
      { id: 'old', body: 'old comment' },
      { id: 'reply', body: 'reply', authorId: 'u', createdAt: 123, parentId: 'old' },
    ],
  }
  const result = { status: 'ok', detail }
  assert.deepEqual(v.parse(contract.actions.read.output, result), result)
})

void test('Discussion capabilities extend the original output without granting absent permissions', () => {
  const list = { status: 'ok', categories: [], discussions: [] }
  const capabilities = { canManage: true, canPublishAnnouncement: false, archived: false }
  assert.deepEqual(v.parse(contract.actions.list.output, list), list)
  assert.deepEqual(v.parse(contract.actions.list.output, { ...list, capabilities }), {
    ...list,
    capabilities,
  })
  assert.equal(
    v.safeParse(contract.actions.list.output, {
      ...list,
      capabilities: { canPublishAnnouncement: true },
    }).success,
    false,
  )
})
