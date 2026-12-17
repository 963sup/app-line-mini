import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyCandidateChanges,
  decideCandidate,
} from '../../../domain/conversation/review-candidates.ts'
import {
  awaitingEvidence,
  candidateSourceText,
  collectConversationEvent,
  conversationMessageLimit,
  resolveConversationMedia,
} from '../../../domain/conversation/conversation.ts'
import type { Conversation } from '../../../domain/conversation/conversation.ts'
import type { CandidateChange } from '../../../domain/conversation/candidate.ts'

void test('候選只接受本次有效來源，去重並阻止對已重新送審版本的舊決定', () => {
  const record: Conversation = {
    policy: {
      id: 'policy',
      resource: { kind: 'Repository', id: 'repository' },
      bindingRevision: 'binding',
      subject: 'manager',
      authors: ['author'],
      candidateTimeZone: 'Asia/Taipei',
      notice: '合成測試',
      startedAt: 1,
      expiresAt: 100,
    },
    messages: [{ id: 'source', at: 10, author: 'author', text: '請聯絡廠商' }],
    extractionPending: ['source'],
    revision: 1,
    removed: [],
    summary: null,
  }
  const change: CandidateChange = {
    kind: 'task',
    title: '聯絡廠商',
    assignee: null,
    date: null,
    target: null,
    sources: ['source'],
    cancel: false,
  }
  assert.throws(() =>
    applyCandidateChanges(record, [{ ...change, sources: ['other'] }], () => 'id'),
  )
  let allocated = 0
  const versions = [
    { ...change, title: '聯絡廠商（A+B）' },
    { ...change, title: '聯絡廠商(A+B)' },
    { ...change, title: '聯絡廠商(AB)' },
    { ...change, title: '聯絡廠商（A+B）', date: '2026-12-11' },
  ]
  const distinct = applyCandidateChanges(record, versions, () => String(++allocated))
  assert.equal(allocated, 3)
  assert.deepEqual(
    distinct.candidates.map((c) => c.title),
    [versions[0].title, versions[2].title, versions[3].title],
  )
  const pending = applyCandidateChanges(record, [change, change], () => String(++allocated))
  assert.equal(pending.candidates.length, 1)
  const decision = {
    candidateId: pending.candidates[0].id,
    revision: 1,
    policyId: 'policy',
    decision: 'confirm' as const,
  }
  assert.deepEqual(decideCandidate(record, decision), { status: 'conflict' })
  for (const sources of [[], ['missing']]) {
    const legacy = { ...pending, candidates: [{ ...pending.candidates[0], sources }] }
    assert.deepEqual(decideCandidate(legacy, decision), { status: 'conflict' })
  }
  assert.deepEqual(decideCandidate(pending, { ...decision, policyId: 'previous' }), {
    status: 'conflict',
  })
  const edited = decideCandidate(pending, {
    ...decision,
    decision: 'edit',
    fields: { ...change, title: '聯絡原廠' },
  })
  assert.ok('record' in edited && edited.record)
  assert.equal(decideCandidate(edited.record, decision).status, 'conflict')
  const accepted = decideCandidate(edited.record, { ...decision, revision: 2 })
  assert.ok('record' in accepted && accepted.record)
  assert.deepEqual(decideCandidate(accepted.record, { ...decision, revision: 2 }), { status: 'ok' })
  const confirmed = accepted.record.candidates[0]
  const subsequent = {
    ...accepted.record,
    messages: [
      ...accepted.record.messages,
      { id: 'followup', at: 15, author: 'author', text: '改期' },
    ],
    extractionPending: ['followup'],
  }
  const restated = applyCandidateChanges(
    subsequent,
    [{ ...change, target: confirmed.id, sources: ['followup'], date: '2026-12-12' }],
    () => assert.fail('已確認事項不得產生新資源'),
  )
  assert.deepEqual(restated.candidates, [confirmed])
  const withdrawn = collectConversationEvent(
    accepted.record,
    { kind: 'remove', id: 'source', at: 20 },
    21,
  )
  assert.deepEqual(withdrawn.candidates, [])
  assert.equal(decideCandidate(withdrawn, { ...decision, revision: 2 }).status, 'conflict')
})

void test('未授權內容只登錄附件；解析結果綁定政策與訊息，收回後禁止晚到結果及重送復活', () => {
  const state: Conversation = {
    policy: {
      id: 'p',
      resource: { kind: 'Repository', id: 'r' },
      bindingRevision: 'b',
      subject: 's',
      authors: ['a'],
      notice: '已告知',
      startedAt: 1,
      expiresAt: 100,
      candidateTimeZone: 'Asia/Taipei',
      collectAttachmentMetadata: true,
    },
    revision: 0,
    messages: [],
    removed: [],
    summary: null,
  }
  const image = {
    kind: 'message',
    author: 'a',
    id: 'm',
    at: 2,
    text: 'LINE 圖片',
    attachment: 'image',
  } as const
  const metadata = collectConversationEvent(state, image, 3)
  assert.equal(metadata.messages[0].parsed, undefined)
  assert.equal(candidateSourceText(metadata.messages[0]), undefined)
  const enabled = { ...state, policy: { ...state.policy, processAttachmentContent: true } }
  assert.equal(collectConversationEvent(enabled, { ...image, author: 'unknown' }, 3), enabled)
  const waiting = collectConversationEvent(enabled, image, 3)
  assert.equal(awaitingEvidence(waiting), true)
  assert.equal(resolveConversationMedia(waiting, 'old', image, '驗收'), waiting)
  const ready = resolveConversationMedia(waiting, 'p', image, '驗收')
  assert.equal(candidateSourceText(ready.messages[0]), '驗收')
  assert.equal(ready.messages[0].text, 'LINE 圖片')
  assert.deepEqual(ready.extractionPending, ['m'])
  assert.equal(resolveConversationMedia(ready, 'p', image, '第二個模型結果'), ready)
  const removed = collectConversationEvent(waiting, { kind: 'remove', at: 4, id: 'm' }, 4)
  assert.equal(resolveConversationMedia(removed, 'p', image, '晚到結果'), removed)
  assert.equal(collectConversationEvent(removed, image, 5), removed)
  const edited = collectConversationEvent(waiting, { ...image, kind: 'edit', at: 4 }, 4)
  assert.equal(edited.messages[0].parsed?.state, 'pending')
  assert.equal(resolveConversationMedia(edited, 'p', image, '舊版附件'), edited)
  assert.equal(
    candidateSourceText(
      resolveConversationMedia(edited, 'p', edited.messages[0], '新版附件').messages[0],
    ),
    '新版附件',
  )
  const excluded = resolveConversationMedia(waiting, 'p', image, null)
  assert.equal(awaitingEvidence(excluded), false)
  assert.equal(candidateSourceText(excluded.messages[0]), undefined)
})

void test('訊息快照滿一百則後拒絕新增，既有訊息仍可編輯與收回', () => {
  assert.equal(conversationMessageLimit, 100)
  const state: Conversation = {
    policy: {
      id: 'p',
      resource: { kind: 'Repository', id: 'r' },
      bindingRevision: 'b',
      subject: 's',
      authors: ['a'],
      notice: '已告知',
      startedAt: 1,
      expiresAt: 100,
    },
    messages: Array.from({ length: 99 }, (_, i) => ({ id: String(i), at: 2, text: '原文' })),
    revision: 99,
    removed: [],
    summary: null,
  }
  const message = { kind: 'message', author: 'a', id: 'last', at: 3, text: '最後一則' } as const
  const full = collectConversationEvent(state, message, 3)
  assert.equal(full.messages.length, 100)
  assert.equal(collectConversationEvent(full, { ...message, id: 'overflow' }, 3), full)
  const edit = collectConversationEvent(full, { ...message, kind: 'edit', at: 4, text: '變更' }, 4)
  assert.equal(edit.messages.at(-1)?.text, '變更')
  const removed = collectConversationEvent(edit, { kind: 'remove', id: 'last', at: 5 }, 5)
  assert.equal(removed.messages.length, 99)
})
