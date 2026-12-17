import assert from 'node:assert/strict'
import test from 'node:test'
import type { Conversation } from '../../../domain/conversation/conversation.ts'
import { confirmedTools } from '../../../domain/confirmed-item/confirmed-tools.ts'
import { digestDay, nextDigestSlot } from '../../../domain/daily-digest/digest-window.ts'

void test('Tools 只投影可查證的已確認來源', () => {
  const slot = Date.UTC(2026, 11, 10, 3)
  const r: Conversation = {
    policy: {
      id: 'p',
      resource: { kind: 'Repository', id: 'r' },
      subject: 'a',
      authors: ['u'],
      bindingRevision: 'r1',
      notice: '已告知',
      startedAt: 0,
      expiresAt: slot + digestDay,
      candidateTimeZone: 'America/Los_Angeles',
    },
    messages: [
      { id: 'manual', at: 10, text: '提醒：2026-12-09 查貨', review: 'confirmed' },
      { id: 'later', at: 11, text: '提醒：2026-12-10 補貨', review: 'confirmed' },
      { id: 'today', at: 12, text: '行程：2026-12-09 點貨', review: 'confirmed' },
      { id: 'old', at: 13, text: '行程：2026-12-08 點貨', review: 'confirmed' },
      { id: 'draft', at: 14, text: '待辦：未審', review: 'pending' },
      { id: 'chat', at: 15, author: 'u', text: '請核對數量' },
    ],
    candidates: [
      {
        id: 'task',
        kind: 'task',
        title: '核對數量',
        sources: ['chat'],
        status: 'confirmed',
        revision: 2,
        date: null,
        assignee: null,
      },
    ],
    removed: [],
    summary: null,
    revision: 1,
  }
  for (const invalid of [{ revision: 0 }, { sources: [] }, { sources: ['missing'] }]) {
    const legacy = { ...r, candidates: [{ ...r.candidates![0], ...invalid }] }
    assert.equal(
      confirmedTools(legacy).some((tool) => tool.id === 'task'),
      false,
    )
  }
  assert.equal(nextDigestSlot(slot - 1), slot)
  assert.equal(nextDigestSlot(slot), slot + digestDay)
  assert.equal(
    confirmedTools({ ...r, extractionPending: ['chat'] }).some((row) => row.id === 'task'),
    false,
  )
  assert.deepEqual(confirmedTools({ ...r, extractionPending: ['greeting'] }), confirmedTools(r))
  assert.equal(
    confirmedTools(r).some((row) => row.id === 'draft'),
    false,
  )
})
