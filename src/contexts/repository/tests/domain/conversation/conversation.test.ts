import assert from 'node:assert/strict'
import test from 'node:test'
import { summarizeConversation } from '../../../application/commands/conversation/summarize-conversation.ts'
import { collectConversationEvent } from '../../../domain/conversation/conversation.ts'
import type { Conversation } from '../../../domain/conversation/conversation.ts'

void test('收回與排除不可被晚到內容復原，期限後拒收', () => {
  const initial: Conversation = {
    policy: {
      id: 'policy',
      resource: { kind: 'Repository', id: 'r' },
      bindingRevision: 'revision',
      subject: 'owner',
      authors: ['allowed'],
      notice: 'notice',
      startedAt: 1,
      expiresAt: 20,
    },
    revision: 0,
    messages: [],
    removed: [],
    summary: null,
  }
  const message = { kind: 'message', id: 'm', author: 'allowed', text: '本文', at: 2 } as const
  assert.equal(collectConversationEvent(initial, { ...message, author: 'other' }, 3), initial)
  assert.equal(collectConversationEvent(initial, message, 20), initial)
  const removed = collectConversationEvent(initial, { kind: 'remove', id: 'm', at: 4 }, 5)
  assert.equal(collectConversationEvent(removed, message, 6), removed)
  const collected = collectConversationEvent(initial, message, 3)
  assert.equal(collectConversationEvent(collected, message, 3), collected)
  const excluded = collectConversationEvent(
    collected,
    { ...message, kind: 'edit', at: 4, text: '' },
    5,
  )
  assert.deepEqual(excluded.messages, [])
  assert.deepEqual(excluded.removed, ['m'])
})

void test('媒體問答限已授權的政策管理者，摘要及其他人的可引用範圍仍限文字', async () => {
  const record: Conversation = {
    policy: {
      id: 'policy',
      resource: { kind: 'Repository', id: 'repo' },
      subject: 'owner',
      authors: ['member'],
      startedAt: 1,
      expiresAt: 20,
      bindingRevision: 'r',
      notice: '合成測試',
      processAttachmentContent: true,
    },
    messages: [
      {
        id: 'photo',
        at: 2,
        attachment: 'image',
        text: '圖片',
        parsed: { state: 'ready', text: '施工公告' },
      },
      {
        id: 'removed-content',
        at: 3,
        attachment: 'file',
        text: '不可引用.txt',
        parsed: { state: 'excluded' },
      },
    ],
    removed: [],
    revision: 2,
    summary: null,
  }
  const forbiddenProvider = () => {
    return Promise.reject(Error('禁止送出來源'))
  }
  assert.equal(await summarizeConversation(record, forbiddenProvider, '公告內容？', 'owner'), null)
  record.policy.includeMediaInAnswers = true
  assert.equal(
    await summarizeConversation(record, forbiddenProvider, '公告內容？', 'another'),
    null,
  )
  assert.equal(await summarizeConversation(record, forbiddenProvider, undefined, 'owner'), null)
  await assert.rejects(
    summarizeConversation(
      record,
      ({ messages }) =>
        Promise.try(() => {
          assert.deepEqual(messages, [{ id: 'photo', at: 2, text: '施工公告' }])
          return [{ title: '公告', detail: '施工', sources: ['removed-content'] }]
        }),
      '公告內容？',
      'owner',
    ),
    /來源引用/,
  )
})
