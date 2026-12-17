import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceSourceReminder } from '../../../domain/reminder/source-reminder.ts'
import type { SourceReminder } from '../../../domain/reminder/source-reminder.ts'

void test('來源期限按 UTC 跨日，當日及逾期才送達，無效日期不觸發', () => {
  const slot = Date.parse('2026-12-31T16:00:00Z')
  const midnight = Date.parse('2027-01-01T00:00:00Z')
  const record: SourceReminder = {
    recipientId: 'user',
    target: { kind: 'milestone', repositoryId: 'repo', milestoneId: 'm' },
    identity: 'source',
    version: 1,
    enabled: true,
    nextAt: slot,
    delivery: null,
  }
  const source = {
    identity: 'source',
    ownerId: 'owner',
    title: 'Milestone',
    number: 1,
    dueOn: '2027-01-01',
  }
  const exhausted = { ...record, version: Number.MAX_SAFE_INTEGER }
  assert.deepEqual(advanceSourceReminder(exhausted, undefined, slot), {
    ...exhausted,
    enabled: false,
    nextAt: null,
  })
  const waiting = advanceSourceReminder(record, source, slot)
  assert.equal(waiting.delivery, null)
  assert.equal(waiting.nextAt, midnight)
  assert.equal(advanceSourceReminder(waiting, source, midnight - 1), waiting)
  const due = advanceSourceReminder(waiting, source, midnight)
  assert.deepEqual(due.delivery, { dueOn: source.dueOn, deliveredAt: midnight, read: false })
  assert.equal(due.nextAt, Date.parse('2027-01-02T00:00:00Z'))
  assert.equal(
    advanceSourceReminder(record, { ...source, dueOn: '2026-12-31' }, midnight).delivery
      ?.deliveredAt,
    midnight,
  )
  assert.equal(
    advanceSourceReminder(record, { ...source, dueOn: '2026-02-29' }, midnight).delivery,
    null,
  )
})
