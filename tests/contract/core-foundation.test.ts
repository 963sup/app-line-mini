import {
  calendarDayTimestamp,
  isCalendarDay,
  nextUtcHourOfDay,
  utcDayKey,
  utcDayMs,
  utcDayStart,
} from '../../src/core/time/calendar-day.ts'
import { parseResourceNumber } from '../../src/core/resource/location.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  matchesExpectedSubject,
  matchesRequiredSubject,
} from '../../src/core/authorization/expected-subject.ts'
import { isSupersededVersion } from '../../src/core/event/fact.ts'
import { operationOutputFor } from '../../src/core/operation/contract.ts'
import { resourceRefKey, sameResourceRef } from '../../src/core/resource/ref.ts'

void test('an optional request subject is checked against the authenticated subject', () => {
  assert.equal(matchesExpectedSubject('actor', undefined), true)
  assert.equal(matchesExpectedSubject('actor', 'actor'), true)
  assert.equal(matchesExpectedSubject('actor', 'other'), false)
  assert.equal(matchesExpectedSubject('actor', ''), false)
})

void test('an applied version supersedes duplicate and older facts', () => {
  assert.equal(isSupersededVersion(2, 1), true)
  assert.equal(isSupersededVersion(2, 2), true)
  assert.equal(isSupersededVersion(2, 3), false)
})

void test('a required request subject rejects missing values', () => {
  assert.equal(matchesRequiredSubject('actor', 'actor'), true)
  assert.equal(matchesRequiredSubject('actor', undefined), false)
  assert.equal(matchesRequiredSubject('actor', 'other'), false)
})

void test('resource keys preserve stored scope encoding and distinguish kind and ID', () => {
  const scope = { kind: 'Repository', id: 'repo' }
  assert.equal(resourceRefKey(scope), '["Repository","repo"]')
  assert.equal(sameResourceRef(scope, { kind: 'Repository', id: 'repo' }), true)
  assert.equal(sameResourceRef(scope, { kind: 'Project', id: 'repo' }), false)
  assert.notEqual(
    resourceRefKey({ kind: 'a:b', id: 'c' }),
    resourceRefKey({ kind: 'a', id: 'b:c' }),
  )
})

void test('operation output is selected from the original validated intent', () => {
  const added = { '~standard': { version: 1 as const, validate: () => ({ value: 'added' }) } }
  const removed = { '~standard': { version: 1 as const, validate: () => ({ value: 'removed' }) } }
  assert.equal(operationOutputFor({ output: added }, { action: 'add' }), added)
  const dispatch = {
    outputFor: (input: { action: 'add' | 'remove' }) => (input.action === 'add' ? added : removed),
  }
  assert.equal(operationOutputFor(dispatch, { action: 'add' }), added)
  assert.equal(operationOutputFor(dispatch, { action: 'remove' }), removed)
})

void test('canonical calendar day parsing preserves date-only precision and rejects rollover', () => {
  for (const day of ['0000-02-29', '1970-01-01', '2000-02-29', '2028-02-29', '9999-12-31']) {
    assert.equal(isCalendarDay(day), true)
    assert.equal(new Date(calendarDayTimestamp(day)!).toISOString(), day + 'T00:00:00.000Z')
  }
  for (const value of [
    null,
    undefined,
    0,
    '',
    { toString: () => assert.fail('calendar validation must not coerce object input') },
    '2027-02-29',
    '1900-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-01',
    '2026-01-00',
    '2026-1-01',
    ' 2026-01-01',
    '2026-01-01T00:00:00Z',
  ]) {
    assert.equal(isCalendarDay(value), false)
    assert.equal(calendarDayTimestamp(value), undefined)
  }
  assert.equal(calendarDayTimestamp('1970-01-01'), 0)
})

void test('resource path numbers use canonical positive safe decimals', () => {
  assert.equal(parseResourceNumber('1'), 1)
  assert.equal(parseResourceNumber('9007199254740991'), Number.MAX_SAFE_INTEGER)
  for (const value of [
    '',
    '0',
    '01',
    '-1',
    '+1',
    '1.0',
    '1e2',
    ' 1',
    '1\n',
    '１',
    '1/2',
    '9007199254740992',
  ])
    assert.equal(parseResourceNumber(value), undefined, JSON.stringify(value))
})

void test('UTC 日界與每日時段嚴格向後推進，跨閏日與世紀不截斷年份', () => {
  assert.equal(utcDayStart(-1), -utcDayMs)
  assert.equal(utcDayKey(-1), '1969-12-31')
  assert.equal(nextUtcHourOfDay(-1, 0), 0)
  const slot = Date.UTC(2024, 1, 29, 3)
  assert.equal(nextUtcHourOfDay(slot - 1, 3), slot)
  assert.equal(nextUtcHourOfDay(slot, 3), Date.UTC(2024, 2, 1, 3))
  assert.equal(utcDayKey(Date.UTC(10000, 0, 1)), '+010000-01-01')
  assert.equal(isCalendarDay(utcDayKey(Date.UTC(10000, 0, 1))), false)
})
