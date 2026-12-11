import { test } from 'node:test'
import assert from 'node:assert/strict'
import { safeParse } from 'valibot'
import { operationOutputFor } from '../../src/core/operation/contract.ts'
import { contract as appointment } from '../../src/contexts/schedule/contracts/operations/appointment/appointment.contract.ts'
import { contract as schedule } from '../../src/contexts/schedule/contracts/operations/calendar-entry/calendar-entry.contract.ts'
import { contract as content } from '../../src/contexts/content/contracts/operations/announcement/announcement.contract.ts'
import { contract as finance } from '../../src/contexts/finance/contracts/operations/expense-claim/expense-claim.contract.ts'
import { contract as digest } from '../../src/contexts/conversation/contracts/operations/digest-subscription/digest-subscription.contract.ts'
import { contract as gists } from '../../src/contexts/account/contracts/operations/gists/gists.contract.ts'
import { contract as sponsors } from '../../src/contexts/account/contracts/operations/sponsors/sponsors.contract.ts'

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

test('calendar entry results follow the requested operation', () => {
  const scheduled = { status: 'ok', id: scope.id, title: 'Event', date: null }
  const list = { status: 'ok', rows: [], nextCursor: null, canWrite: true }
  const cancelled = { status: 'ok', id: scope.id, cancelledAt: 1 }
  const completed = { status: 'ok', id: scope.id, completedAt: 2 }
  for (const [action, success] of [
    ['list', list],
    ['create', scheduled],
    ['reschedule', scheduled],
    ['cancel', cancelled],
    ['complete', completed],
  ] as const) {
    const output = operationOutputFor(schedule, { action })
    assert.equal(safeParse(output, success).success, true, action)
    assert.equal(safeParse(output, { status: 'ok' }).success, false, action)
    assert.equal(safeParse(output, action === 'list' ? scheduled : list).success, false, action)
    assert.equal(safeParse(output, { status: 'forbidden' }).success, true, action)
  }
  assert.equal(safeParse(schedule.actions.cancelReminder.output, completed).success, false)
  assert.equal(safeParse(schedule.actions.completeReminder.output, cancelled).success, false)
})

test('appointment queries require their own payload and commands report the resulting state', () => {
  const record = { id: scope.id, version: 1, title: 'Appointment', startsAt: 1, endsAt: 2 }
  const scheduled = { status: 'ok', record: { ...record, state: 'scheduled' } }
  const cancelled = { status: 'ok', record: { ...record, state: 'cancelled' } }
  const list = { status: 'ok', appointments: [scheduled.record] }
  assert.equal(safeParse(appointment.actions.list.output, list).success, true)
  assert.equal(safeParse(appointment.actions.agenda.output, list).success, false)
  assert.equal(safeParse(appointment.actions.read.output, { status: 'ok' }).success, false)
  assert.equal(safeParse(appointment.actions.schedule.output, scheduled).success, true)
  assert.equal(safeParse(appointment.actions.reschedule.output, cancelled).success, false)
  assert.equal(safeParse(appointment.actions.cancel.output, cancelled).success, true)
  assert.equal(safeParse(appointment.actions.cancel.output, scheduled).success, false)
})

test('digest subscription operations enforce consent and their own outcomes', () => {
  const policyId = '28dbfd75-46a2-4139-9f99-650f42ce59a1'
  const group = {
    subject: 'user',
    groupId: 'C' + '1'.repeat(32),
    destination: 'U' + '2'.repeat(32),
    resource: { kind: 'Repository', id: 'repo' },
    policyId,
    version: 0,
  }
  assert.equal(
    safeParse(digest.input, { ...group, action: 'subscribe', recipient: group.destination })
      .success,
    false,
  )
  assert.equal(safeParse(digest.input, { ...group, action: 'cancel' }).success, true)
  assert.equal(safeParse(digest.actions.read.output, { status: 'ok' }).success, false)
  assert.equal(
    safeParse(digest.actions.subscribe.output, { status: 'ok', state: 'cancelled', policyId })
      .success,
    false,
  )
  assert.equal(
    safeParse(digest.actions.cancel.output, { status: 'ok', state: 'cancelled', policyId }).success,
    true,
  )
})

test('Gist reads require the visible collection and edits require a revision', () => {
  const id = '28dbfd75-46a2-4139-9f99-650f42ce59a1'
  assert.equal(safeParse(gists.actions.list.output, { status: 'ok', id }).success, false)
  assert.equal(safeParse(gists.actions.create.output, { status: 'ok', id }).success, true)
  assert.equal(
    safeParse(gists.actions.edit.input, {
      action: 'edit',
      id,
      subject: 'owner',
      title: 'Example',
      filename: 'example.txt',
      content: 'Body',
      public: false,
    }).success,
    false,
  )
  assert.equal(safeParse(gists.actions.delete.output, { status: 'conflict' }).success, true)
})

test('sponsor transport resolves legacy bookmarks to the correct named intent', () => {
  const target = { subject: 'actor', accountId: 'sponsor' }
  for (const [saved, action] of [
    [true, 'bookmark'],
    [false, 'removeBookmark'],
  ] as const) {
    const current = safeParse(sponsors.input, { ...target, action })
    const legacy = safeParse(sponsors.input, { ...target, action: 'save', saved })
    assert.ok(current.success && legacy.success)
    assert.deepEqual(legacy.output, current.output)
    assert.deepEqual(legacy.output, { ...target, action })
  }
  assert.equal(safeParse(sponsors.input, { ...target, action: 'save' }).success, false)
  assert.equal(safeParse(sponsors.actions.list.output, { status: 'ok' }).success, false)
  assert.equal(safeParse(sponsors.actions.unpublish.input, { action: 'unpublish' }).success, false)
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

test('personal expenses normalize legacy intents and require their own results', () => {
  const draft = {
    expectedSubject: 'user',
    id: 'draft',
    title: 'Receipt',
    amount: '2',
    currency: 'USD',
  }
  for (const [version, action] of [
    [undefined, 'createDraft'],
    [1, 'updateDraft'],
  ] as const) {
    const parsed = safeParse(finance.input, { ...draft, action: 'saveDraft', version })
    assert.ok(parsed.success)
    assert.equal(parsed.output.action, action)
    assert.equal(safeParse(finance.outputFor(parsed.output), { status: 'ok' }).success, false)
  }
  assert.equal(
    safeParse(finance.input, { ...draft, action: 'createDraft', version: 1 }).success,
    false,
  )
  assert.equal(safeParse(finance.input, { ...draft, action: 'updateDraft' }).success, false)
  const reviewed = safeParse(finance.input, {
    expectedSubject: 'reviewer',
    id: 'draft',
    version: 1,
    submitter: 'user',
    action: 'reviewPersonal',
    decision: 'reject',
  })
  assert.ok(reviewed.success)
  assert.equal(reviewed.output.action, 'rejectPersonal')
  assert.equal(safeParse(finance.actions.list.output, { status: 'ok', totals: [] }).success, false)
})
