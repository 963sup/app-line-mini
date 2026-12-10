import assert from 'node:assert/strict'
import test from 'node:test'
import type { Conversation } from '../../../domain/conversation/conversation.ts'
import { completeTool } from '../../../domain/confirmed-item/complete-tool.ts'
import { confirmedTools } from '../../../domain/confirmed-item/confirmed-tools.ts'
import {
  digestDay,
  nextDigestSlot,
  outstandingTools,
} from '../../../domain/daily-digest/digest-window.ts'

test('同一 Tools 投影區分未確認、未結與已完成，依資源時區選取到期日', () => {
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
    assert.equal(confirmedTools(legacy).some((tool) => tool.id === 'task'), false)
  }
  assert.equal(nextDigestSlot(slot - 1), slot)
  assert.equal(nextDigestSlot(slot), slot + digestDay)
  assert.deepEqual(
    outstandingTools(r, slot).map((x) => x.id),
    ['manual', 'today', 'task'],
  )
  const intent = { origin: 'candidate' as const, itemId: 'task', policyId: 'p', sourceVersion: 2 }
  for (const input of [
    { ...intent, sourceVersion: 1 },
    { ...intent, policyId: 'other' },
    { ...intent, origin: 'message' as const },
  ])
    assert.equal(completeTool(r, input, 50), undefined)
  assert.equal(completeTool({ ...r, extractionPending: ['chat'] }, intent, 50), undefined)
  const unrelated = { ...r, extractionPending: ['greeting'] }
  assert.deepEqual(confirmedTools(unrelated), confirmedTools(r))
  assert.deepEqual(outstandingTools(unrelated, slot), outstandingTools(r, slot))
  const closed = completeTool(unrelated, intent, 50)!
  assert.equal(completeTool(closed, intent, 60), closed)
  assert.equal(confirmedTools(closed).find((x) => x.id === 'task')?.completedAt, 50)
  assert.deepEqual(
    outstandingTools(closed, slot).map((x) => x.id),
    ['manual', 'today'],
  )
})
