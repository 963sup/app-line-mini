import {
  answerPublication,
  discussionAccess,
  discussionOpening,
  sameDiscussionComment,
  sameDiscussionOpening,
} from '../../../domain/discussion/discussion.ts'
import { manageDiscussions } from '../../../application/commands/discussion/manage-discussions.ts'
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

void test('討論授權由同一規則提供，公告發布額外驗證維護資格，撤回後不得重送', async () => {
  const start = { action: 'start', id: 'd', title: 'A', body: 'B', categoryId: 'c' } as const
  assert.equal(discussionAccess('start'), 'read')
  assert.equal(discussionAccess('revise-announcement'), 'maintain')
  assert.equal(discussionAccess('moderate-comment'), 'write')
  const rejected = await manageDiscussions(
    false,
    { action: 'withdraw-announcement', discussionId: 'd', version: 1 },
    () => assert.fail(),
  )
  assert.equal(rejected.status, 'forbidden')
  assert.equal(discussionOpening('announcement')?.permission, 'maintain')
  assert.equal(discussionOpening('open')?.permission, 'read')
  assert.equal(discussionOpening('unknown'), undefined)
  const receipt = {
    repositoryId: 'r',
    categoryId: 'c',
    authorId: 'u',
    title: 'edited',
    body: 'edited',
    announcementCreationHash: 'hash',
  }
  assert.equal(sameDiscussionOpening(receipt, 'r', 'u', start, 'announcement', 'hash'), true)
  assert.equal(sameDiscussionOpening(receipt, 'r', 'u', start, 'open', 'hash'), false)
  assert.equal(
    sameDiscussionOpening(
      { ...receipt, announcementWithdrawnAt: 0 },
      'r',
      'u',
      start,
      'announcement',
      'hash',
    ),
    false,
  )
  assert.equal(
    sameDiscussionOpening(
      { ...receipt, title: 'A', body: 'B', announcementCreationHash: undefined },
      'r',
      'u',
      start,
      'announcement',
      'hash',
    ),
    true,
  )
})

void test('重送留言仍須核對原作者、父項和關閉狀態，答案事件只在改選時前進', () => {
  const receipt = { authorId: 'u', parentId: 'p', body: 'initial' }
  const intent = { body: 'initial', parentId: 'p' }
  assert.equal(sameDiscussionComment(receipt, false, 'u', intent, String), true)
  assert.equal(sameDiscussionComment(receipt, true, 'u', intent, String), false)
  assert.equal(sameDiscussionComment(receipt, false, 'x', intent, String), false)
  assert.equal(sameDiscussionComment(receipt, false, 'u', { body: 'initial' }, String), false)
  assert.equal(answerPublication({ answerId: 'a' }, 'b', { deleted: true }), undefined)
  assert.deepEqual(answerPublication({ answerId: 'a' }, 'a', {}), { publish: false })
  assert.deepEqual(answerPublication({ answerId: 'a', collaborationRevision: 2 }, 'b', {}), {
    publish: true,
    collaborationRevision: 3,
  })
})
