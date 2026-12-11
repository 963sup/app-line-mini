import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeParse } from 'valibot'
import { contract as schedule } from '../../src/contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract.ts'
import { contract as content } from '../../src/contexts/content/contracts/operations/announcement/announcement.contract.ts'
import { contract as finance } from '../../src/contexts/finance/contracts/operations/expense-claim/expense-claim.contract.ts'

const scope = { subject: 'user', ownerId: 'owner', repositoryId: 'repository', id: 'item' }

test('source contracts distinguish event and reminder transitions', () => {
  assert.equal(
    safeParse(schedule.input, { ...scope, kind: 'event', action: 'complete' }).success,
    false,
  )
  assert.equal(
    safeParse(schedule.input, { ...scope, kind: 'reminder', action: 'complete' }).success,
    true,
  )
  assert.equal(
    safeParse(schedule.input, { ...scope, kind: 'event', action: 'approve' }).success,
    false,
  )
  assert.equal(
    safeParse(schedule.input, {
      ...scope,
      kind: 'event',
      action: 'reschedule',
      title: 'Event',
      date: '2026-12-11',
      expectedTitle: 'Before',
      expectedDate: null,
    }).success,
    true,
  )
})

test('announcement revision and expense review remain separate named intents', () => {
  assert.equal(
    safeParse(content.input, { ...scope, action: 'revise', title: 'A', body: 'B' }).success,
    false,
  )
  assert.equal(
    safeParse(content.input, {
      ...scope,
      action: 'revise',
      title: 'A',
      body: 'B',
      version: 1,
    }).success,
    true,
  )
  assert.equal(safeParse(finance.input, { ...scope, action: 'publish' }).success, false)
  assert.equal(safeParse(finance.input, { ...scope, action: 'approve', version: 1 }).success, true)
})
