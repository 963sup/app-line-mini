import assert from 'node:assert/strict'
import test from 'node:test'
import { digestDay } from '../../../domain/daily-digest/digest-window.ts'
import type {
  Conversation,
  ConversationSummary,
} from '../../../domain/conversation/conversation.ts'
import {
  authorizedDigest,
  finishDigestContent,
  prepareDigestContent,
} from '../../../application/commands/conversation/scheduled-digest.ts'

void test('摘要重試重驗本人與時間窗，並行完成時沿用先提交的結果', async () => {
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
