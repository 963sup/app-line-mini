import assert from 'node:assert/strict'
import test from 'node:test'
import {
  authorizedConversation,
  permitsConversationPolicy,
} from '../../../application/queries/conversation/permits-conversation-policy.ts'
import { digestDay } from '../../../domain/daily-digest/digest-window.ts'
import { collectConversationEvent } from '../../../domain/conversation/conversation.ts'
import type {
  Conversation,
  ConversationSummary,
} from '../../../domain/conversation/conversation.ts'
import {
  authorizedDigest,
  finishDigestContent,
  prepareDigestContent,
  resolveDigestContent,
} from '../../../application/commands/conversation/scheduled-digest.ts'

function scheduledConversation() {
  const slot = digestDay
  const period = { policyId: 'p', version: 1, slot }
  const record: Conversation = {
    policy: {
      id: 'p',
      bindingRevision: 'b',
      subject: 'owner',
      notice: '已授權',
      authors: ['author'],
      startedAt: 0,
      expiresAt: 3 * digestDay,
      resource: { kind: 'Repository', id: 'r' },
    },
    digest: { recipient: 'line', since: 10, nextAt: slot, notice: '每日交付' },
    digestVersion: 1,
    revision: 3,
    summary: null,
    removed: [],
    messages: [{ id: 'm', at: 10, text: '明天驗收', author: 'author' }],
  }
  const permitted = () => Promise.resolve(true)
  return { slot, period, record, permitted }
}

void test('摘要重試重驗本人與時間窗，並行完成時沿用先提交的結果', async () => {
  const { slot, period, record, permitted } = scheduledConversation()
  for (const now of [slot - 1, slot + digestDay])
    assert.equal(await authorizedDigest(record, period, now, permitted), undefined)
  const initial = await authorizedDigest(record, period, slot, permitted)
  assert.ok(initial)
  assert.equal(
    await prepareDigestContent(initial, slot, 'other', () => Promise.try(() => assert.fail())),
    undefined,
  )
  const generated = await prepareDigestContent(initial, slot, 'owner', ({ messages }) =>
    Promise.try(() => {
      assert.deepEqual(
        messages.map((m) => m.id),
        ['m'],
      )
      return [{ title: '驗收', detail: '明天驗收', sources: ['m'] }]
    }),
  )
  assert.ok(generated?.summary)
  const first: ConversationSummary = {
    ...generated.summary,
    topics: [{ title: '首次提交', detail: '明天驗收', sources: ['m'] }],
  }
  const current = await authorizedDigest(
    {
      ...record,
      digest: {
        ...initial.subscription,
        cached: {
          slot,
          revision: record.revision,
          summary: first,
        },
      },
    },
    period,
    slot,
    permitted,
  )
  assert.ok(current)
  const noWrite = () => assert.fail('禁止覆寫已提交的快取')
  assert.equal(
    finishDigestContent(current, initial, 'other', slot, generated.summary, noWrite, []),
    undefined,
  )
  assert.equal(
    finishDigestContent(current, initial, 'owner', slot, generated.summary, noWrite, [])?.summary,
    first,
  )
})

void test('訂閱換版、政策失效或推論中解除收件人綁定，禁止派送與快取', async () => {
  const { slot, period, record, permitted } = scheduledConversation()
  for (const changed of [
    { ...period, version: 0 },
    { ...period, policyId: 'previous' },
  ])
    assert.equal(await authorizedDigest(record, changed, slot, permitted), undefined)
  assert.equal(
    await authorizedDigest(record, period, slot, () => Promise.resolve(false)),
    undefined,
  )
  let linked = true
  const result = await resolveDigestContent(slot, {
    prepare: () => authorizedDigest(record, period, slot, permitted),
    subjectFor: () => Promise.resolve(linked ? 'owner' : undefined),
    provide: () => {
      linked = false
      return Promise.resolve([{ title: '驗收', detail: '明天驗收', sources: ['m'] }])
    },
    commit: (prepared, subject, content) =>
      Promise.try(() =>
        finishDigestContent(
          prepared,
          prepared,
          subject,
          slot,
          content.summary,
          () => assert.fail('收件人已解除綁定'),
          [],
        ),
      ),
  })
  assert.equal(linked, false)
  assert.equal(result, undefined)
})

void test('撤回來源後拒絕晚到的摘要，重試也不可沿用上一版的快取', async () => {
  const { slot, period, record, permitted } = scheduledConversation()
  const initial = await authorizedDigest(record, period, slot, permitted)
  assert.ok(initial)
  const cached = {
    ...record,
    digest: {
      ...initial.subscription,
      cached: {
        slot,
        revision: record.revision,
        summary: {
          topics: [{ title: '舊版', detail: '不得引用', sources: ['m'] }],
          covered: ['m'],
          range: { from: 10, until: 11 },
        },
      },
    },
  }
  const withdrawn = collectConversationEvent(cached, { kind: 'remove', id: 'm', at: slot }, slot)
  const current = await authorizedDigest(withdrawn, period, slot, permitted)
  assert.ok(current)
  const noWrite = () => assert.fail('舊摘要不得寫回')
  await assert.rejects(
    resolveDigestContent(slot, {
      prepare: () => Promise.resolve(initial),
      subjectFor: () => Promise.resolve('owner'),
      provide: () => Promise.resolve([{ title: '晚到', detail: '明天驗收', sources: ['m'] }]),
      commit: (prepared, subject, content) =>
        Promise.try(() =>
          finishDigestContent(current, prepared, subject, slot, content.summary, noWrite, []),
        ),
    }),
    /來源已變更/,
  )
  const retry = await prepareDigestContent(current, slot, 'owner', () =>
    Promise.try(() => assert.fail('撤回後已無可供推論的來源')),
  )
  assert.ok(retry)
  assert.equal(retry.summary, null)
})

void test('摘要提交按當前群組時區篩選未結項目，未設定時採 UTC', async () => {
  const slot = Date.parse('2026-12-31T16:00:00Z')
  const record: Conversation = {
    policy: {
      id: 'p',
      bindingRevision: 'b',
      subject: 'owner',
      notice: '已授權',
      authors: ['author'],
      startedAt: 0,
      expiresAt: slot + digestDay,
      resource: { kind: 'Repository', id: 'r' },
    },
    digest: { recipient: 'line', since: 0, nextAt: slot, notice: '每日交付' },
    digestVersion: 1,
    revision: 1,
    summary: null,
    removed: [],
    messages: [],
  }
  const period = { policyId: 'p', version: 1, slot }
  const prepared = await authorizedDigest(record, period, slot, () => Promise.resolve(true))
  assert.ok(prepared)
  const rows = ['2026-12-31', '2027-01-01'].map((date) => ({
    id: date,
    origin: 'message' as const,
    version: 1,
    at: slot - 1,
    sources: [date],
    item: { kind: 'event' as const, title: date, date },
  }))
  const finish = (current: NonNullable<typeof prepared>) =>
    finishDigestContent(current, prepared, 'owner', slot, null, () => {}, rows)?.outstanding
  assert.deepEqual(finish(prepared), [rows[0].item])
  const current = await authorizedDigest(
    { ...record, policy: { ...record.policy, candidateTimeZone: 'Asia/Taipei' } },
    period,
    slot,
    () => Promise.resolve(true),
  )
  assert.ok(current)
  assert.deepEqual(finish(current), [rows[1].item])
})

void test('對話查詢只接受目前政策世代、本人及可證實的有效期限', async () => {
  const { record, slot, permitted } = scheduledConversation()
  const denied = () => Promise.try(() => assert.fail('失效來源不得再查詢綁定'))
  for (const expiresAt of [slot, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(
      await permitsConversationPolicy({ ...record.policy, expiresAt }, slot, denied),
      false,
    )
  }
  assert.equal(await permitsConversationPolicy(record.policy, Number.NaN, denied), false)
  assert.equal(
    await permitsConversationPolicy({ ...record.policy, bindingRevision: '' }, slot, denied),
    false,
  )
  assert.equal(
    await permitsConversationPolicy(record.policy, slot, () =>
      Promise.resolve({ revision: 'old' }),
    ),
    false,
  )
  assert.equal(
    await permitsConversationPolicy(record.policy, slot, () => Promise.resolve({ revision: 'b' })),
    true,
  )
  assert.equal(await authorizedConversation(record, { subject: 'other' }, denied), undefined)
  assert.equal(await authorizedConversation(record, { policyId: 'old' }, denied), undefined)
  for (const expected of [{ policyId: 'p' }, { subject: 'owner' }]) {
    assert.equal(await authorizedConversation(record, expected, permitted), record)
    assert.equal(
      await authorizedConversation(record, expected, () => Promise.resolve(false)),
      undefined,
    )
    assert.equal(await authorizedConversation(undefined, expected, denied), undefined)
  }
})
