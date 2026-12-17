import assert from 'node:assert/strict'
import test from 'node:test'
import { dueDigestItems } from '../../../domain/daily-digest/digest-items.ts'

void test('同一時刻，摘要按群組政策時區選取當日行程', () => {
  const slot = Date.parse('2026-12-31T16:00:00Z')
  const rows = [
    { item: { kind: 'event', date: '2026-12-31' } },
    { item: { kind: 'event', date: '2027-01-01' } },
  ]
  assert.deepEqual(dueDigestItems(rows, slot, 'Asia/Taipei'), [rows[1]])
  assert.deepEqual(dueDigestItems(rows, slot, 'UTC'), [rows[0]])
})

void test('摘要保留未結的待辦與提醒，排除已結、未到期、非當日行程及其他種類', () => {
  const due = [
    { item: { kind: 'task', date: null } },
    { item: { kind: 'reminder', date: '2026-05-01' } },
    { item: { kind: 'task', date: '2026-05-02' } },
  ]
  const rows = [
    ...due,
    { item: { kind: 'task' }, completedAt: 0 },
    { item: { kind: 'reminder', date: '2026-05-03' } },
    { item: { kind: 'event', date: '2026-05-01' } },
    { item: { kind: 'event' } },
    { item: { kind: 'announcement' } },
  ]
  assert.deepEqual(dueDigestItems(rows, Date.parse('2026-05-02T00:00:00Z'), 'UTC'), due)
})
