import { transactionScopeBrand } from '../../src/core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../src/core/transaction/transaction-unit-of-work.core.ts'
import {
  isAccountMember,
  isOrganizationId,
  mayManageOwners,
} from '../../src/contexts/governance/contracts/organization-public.api.ts'
import {
  manageOrganizationTime,
  operateOrganizationTime,
} from '../../src/contexts/operations/contracts/workforce-application.api.ts'
import { organizationTimeContract } from '../../src/contexts/operations/contracts/workforce-time-organization-time.contract.ts'
import { expect, test } from 'vitest'
import * as v from 'valibot'
import {
  organizationObservations,
  readWorkingTime,
} from '../../src/contexts/operations/application/workforce-working-time.query.ts'
import { readParticipation } from '../../src/contexts/operations/application/workforce-read-participation.query.ts'
import { workPeriodSchema } from '../../src/contexts/operations/contracts/workforce-working-time.schema.ts'
import { participationSchemas } from '../../src/contexts/operations/contracts/workforce-public.api.ts'
import type { WorkEvidence } from '../../src/contexts/operations/ports/outbound/workforce-participation.out-port.ts'

const hour = 3600000
const t = (h: number) => Date.parse('2026-12-24T00:00:00+08:00') + h * hour
const span = (a: number, b: number) => ({ from: t(a), until: t(b) })
const subject = 'self'
const anchor = {
  id: 'a'.repeat(64),
  subject,
  ownerGeneration: 1,
  checkedInAt: t(9),
  checkedOutAt: t(20),
}
const day = '2026-12-24',
  next = '2026-12-25'
const version = 'c'.repeat(64)
const edition = {
  calendarId: 'tw',
  version,
  source: 'fixture',
  timeZone: 'Asia/Taipei',
  firstDay: day,
  lastDay: next,
  events: [{ id: 'holiday', date: next, category: 'public-holiday' as const, name: 'Holiday' }],
}
const lunch = {
  kind: 'break' as const,
  status: 'closed' as const,
  subject,
  id: 'b'.repeat(64),
  requestedAt: t(12),
  ...span(12, 13),
}
function evidence(): WorkEvidence {
  return {
    periods: [
      v.parse(workPeriodSchema, {
        attendanceRule: 'closed-sessions',
        breakRule: 'deduct-closed',
        dailyLimitMs: 8 * hour,
        periodLimitMs: 12 * hour,
        policyVersion: 'p1',
        plan: {
          subject,
          version: 'v1',
          calendarId: 'tw',
          calendarVersion: version,
          days: [
            { date: day, kind: 'working-day', shifts: [span(9, 12), span(13, 18)] },
            { date: next, kind: 'working-day', shifts: [span(24, 32)] },
          ],
          holidays: [],
        },
      }),
    ],
    calendar: () => Promise.resolve(edition),
    records: () => Promise.resolve([lunch, lunch]),
    sessions: () => Promise.resolve([anchor, anchor]),
  }
}
test('own receipt replays through the public list schema without exposing the plan', async () => {
  const input = {
    action: 'list' as const,
    ownerId: 'organization:01234567-aaaa-aaaa-aaaa-0123456789ab',
    repositoryId: '01234567-aaaa-aaaa-aaaa-0123456789ab',
    sessionId: anchor.id,
  }
  const access = { canManage: true, archived: false, ownerGeneration: 1 }
  let reads = 0
  const source = {
    pointer: () => Promise.resolve(undefined),
    movement: () => Promise.resolve(undefined),
    session: () => Promise.resolve(anchor),
    authorize: () => Promise.resolve(access),
    observations: () => Promise.resolve([]),
    list: () => Promise.resolve([]),
    evidence: () => {
      reads++
      return Promise.resolve(evidence())
    },
  }
  const read = async () =>
    v.parse(
      participationSchemas.list.output,
      await readParticipation(source, subject, input, access),
    )
  const first = await read()
  expect(first).toEqual(await read())
  expect(first).toMatchObject({
    workingTime: {
      status: 'calculated',
      days: [
        {
          date: day,
          workedMs: 10 * hour,
          regularMs: 8 * hour,
          deductedMs: hour,
          overtimeCandidateMs: 2 * hour,
        },
      ],
    },
  })
  expect(JSON.stringify(first)).not.toContain('shifts')
  expect(await readParticipation(source, 'manager', input, access)).toMatchObject({ sessions: [] })
  expect(
    await readParticipation(source, subject, input, { ...access, ownerGeneration: 2 }),
  ).not.toHaveProperty('workingTime')
  expect(
    await readParticipation(source, subject, { ...input, ownerId: subject }, access),
  ).not.toHaveProperty('workingTime')
  expect(reads).toBe(2)
})
test('cross-midnight consumes prior sessions once and applies the period cap only once', async () => {
  const overnight = { ...anchor, id: 'd'.repeat(64), checkedInAt: t(22), checkedOutAt: t(26) }
  const src = evidence()
  src.sessions = () =>
    Promise.resolve([anchor, overnight, { ...anchor, subject: 'other', checkedInAt: t(0) }])
  expect(await readWorkingTime(overnight, src)).toMatchObject({
    days: [
      { date: day, workedMs: 12 * hour, regularMs: 8 * hour, overtimeCandidateMs: 4 * hour },
      {
        date: next,
        workedMs: 2 * hour,
        regularMs: 0,
        overtimeCandidateMs: 2 * hour,
        periodWorkedMs: 14 * hour,
      },
    ],
  })
  src.periods[0].periodLimitMs = 13 * hour
  expect(await readWorkingTime(overnight, src)).toMatchObject({
    days: [{ date: day }, { regularMs: hour, overtimeCandidateMs: hour }],
  })
  src.periods[0].plan.holidays.push({ date: next, eventId: 'holiday', basisId: 'agreement' })
  expect(await readWorkingTime(overnight, src)).toMatchObject({
    days: [{ date: day }, { kind: 'public-holiday', regularMs: 0, overtimeCandidateMs: 2 * hour }],
  })
})
test('paid lunch, approved replacement, pending changes and incomplete evidence', async () => {
  const src = evidence()
  src.periods[0].breakRule = 'paid'
  expect(await readWorkingTime(anchor, src)).toMatchObject({
    days: [{ workedMs: 11 * hour, deductedMs: 0 }],
  })
  src.records = () =>
    Promise.resolve([
      { ...lunch, kind: 'correction', sessionId: anchor.id, status: 'approved', ...span(13, 18) },
      { ...lunch, kind: 'correction', sessionId: anchor.id, status: 'pending' },
    ])
  expect(await readWorkingTime(anchor, src)).toMatchObject({
    days: [{ workedMs: 5 * hour, regularMs: 5 * hour, overtimeCandidateMs: 0 }],
  })
  src.periods[0].breakRule = 'deduct-closed'
  src.records = () => Promise.resolve([{ ...lunch, status: 'open', until: undefined }])
  expect(await readWorkingTime(anchor, src)).toMatchObject({ status: 'incomplete' })
  expect(await readWorkingTime({ ...anchor, checkedOutAt: undefined }, src)).toBeUndefined()
  expect(await readWorkingTime(anchor, { ...src, periods: [] })).toEqual({
    status: 'missing-plan',
    elapsedMs: 11 * hour,
  })
  expect(
    await readWorkingTime(anchor, { ...src, periods: [...src.periods, ...src.periods] }),
  ).toMatchObject({ status: 'incomplete' })
})

test('checkout requires the pinned Taiwan calendar even when another zone has the same offset', async () => {
  const src = evidence()
  expect(await readWorkingTime(anchor, src)).toMatchObject({ status: 'calculated' })
  for (const snapshot of [
    undefined,
    { ...edition, version: 'a'.repeat(64) },
    { ...edition, timeZone: 'Asia/Singapore' },
  ]) {
    src.calendar = () => Promise.resolve(snapshot)
    expect(await readWorkingTime(anchor, src)).toMatchObject({ status: 'incomplete' })
  }
})

test('midnight end does not require a following day and rest day has no regular time', async () => {
  const src = evidence()
  const receipt = { ...anchor, checkedInAt: t(20), checkedOutAt: t(24) }
  src.sessions = () => Promise.resolve([receipt])
  src.periods[0].plan.days = [{ date: day, kind: 'rest-day', shifts: [] }]
  expect(await readWorkingTime(receipt, src)).toMatchObject({
    days: [{ date: day, kind: 'rest-day', regularMs: 0, overtimeCandidateMs: 4 * hour }],
  })
})

test('a new period resets its limit and either missing date blocks partial daily totals', async () => {
  const overnight = { ...anchor, checkedInAt: t(22), checkedOutAt: t(26) }
  const src = evidence()
  src.sessions = () => Promise.resolve([overnight])
  const [prior] = src.periods
  const current = structuredClone(prior)
  prior.plan.days = prior.plan.days.slice(0, 1)
  prior.periodLimitMs = hour
  current.plan.days = current.plan.days.slice(1)
  current.policyVersion = 'p2'
  current.periodLimitMs = 2 * hour
  expect(await readWorkingTime(overnight, src)).toEqual({
    status: 'missing-plan',
    elapsedMs: 4 * hour,
  })
  src.periods = [current, prior]
  expect(await readWorkingTime(overnight, src)).toMatchObject({
    days: [
      { date: day, policyVersion: 'p1', periodWorkedMs: 2 * hour, overtimeCandidateMs: 2 * hour },
      {
        date: next,
        policyVersion: 'p2',
        periodWorkedMs: 2 * hour,
        regularMs: 2 * hour,
        overtimeCandidateMs: 0,
      },
    ],
  })
})
test('policy inputs require a version, valid limits and explicit deduction authority', () => {
  const [period] = evidence().periods
  for (const patch of [
    { policyVersion: ' ' },
    { periodLimitMs: -1 },
    { dailyLimitMs: 1.5 },
    { breakRule: undefined },
    { attendanceRule: undefined },
  ]) {
    expect(v.safeParse(workPeriodSchema, { ...period, ...patch }).success).toBe(false)
  }
})

test('two repositories share one cap, exclude stale sources and union overlapping sessions and breaks', async () => {
  const src = evidence()
  const org = 'organization:a'
  const receipt = { ...anchor, checkedInAt: t(16), ownerGeneration: 7 }
  const source = (
    repositoryId: string,
    ownerId: string,
    ownerGeneration: number,
    sessions: Array<typeof anchor>,
  ) => ({
    ownerId,
    repositoryId,
    ownerGeneration,
    sessions: () => Promise.resolve(sessions),
    records: () => Promise.resolve([lunch]),
  })
  const timeline = organizationObservations(org, subject, [
    source('A', org, 1, [
      { ...anchor, id: 'old', checkedOutAt: t(17) },
      { ...anchor, checkedInAt: t(0), ownerGeneration: 0 },
    ]),
    source('B', org, 7, [receipt, { ...receipt, checkedInAt: t(0), subject: 'other' }]),
    source('C', 'organization:b', 1, [{ ...anchor, checkedInAt: t(0) }]),
    source('D', subject, 1, [{ ...anchor, checkedInAt: t(0) }]),
  ])
  expect(await readWorkingTime(receipt, { ...src, ...timeline })).toMatchObject({
    days: [
      {
        observedMs: 11 * hour,
        workedMs: 10 * hour,
        regularMs: 8 * hour,
        overtimeCandidateMs: 2 * hour,
      },
    ],
  })
  const single = source('B', org, 7, [receipt])
  const isolated = organizationObservations(org, subject, [single])
  expect(await readWorkingTime(receipt, { ...src, ...isolated })).toMatchObject({
    days: [{ observedMs: 4 * hour, workedMs: 4 * hour, regularMs: 2 * hour }],
  })
  src.periods[0].dailyLimitMs = 6 * hour
  expect(await readWorkingTime(receipt, { ...src, ...timeline })).toMatchObject({
    days: [{ regularMs: 6 * hour, overtimeCandidateMs: 4 * hour }],
  })
})

test('organization owner publishes once, stale updates fail and day review is bound to fresh totals', async () => {
  const scope = {
    organizationId: 'organization:a',
    member: subject,
    expectedSubject: 'boss',
    date: day,
  }
  const src = evidence()
  const period = src.periods[0]
  src.periods = []
  let writes = 0
  let state: 'pending' | 'approved' | 'rejected' = 'pending'
  const store = {
    ...src,
    key: (parts: ReadonlyArray<string>) => JSON.stringify(parts),
    head: () => Promise.resolve(version),
    publish: (p: typeof period) => {
      writes++
      store.periods = [p]
    },
    decision: () => Promise.resolve(state),
    decide: (_key: string, verdict: 'approved' | 'rejected') => {
      writes++
      state = verdict
    },
  }
  const ports = {
    now: t(25),
    organization: true,
    store: () => Promise.resolve(store),
    authority: () => Promise.resolve({ owner: true, member: true }),
  }
  const publish = { ...scope, action: 'publish' as const, period, expectedVersion: null }
  const read = { ...scope, action: 'read' as const }
  expect(v.safeParse(organizationTimeContract.input, { ...read, owner: true }).success).toBe(false)
  for (const facts of [
    { owner: true, member: false },
    { owner: false, member: true },
  ])
    expect(
      await manageOrganizationTime('boss', publish, {
        ...ports,
        authority: () => Promise.resolve(facts),
      }),
    ).toEqual({ status: 'forbidden' })
  expect(await manageOrganizationTime('boss', publish, { ...ports, organization: false })).toEqual({
    status: 'forbidden',
  })
  expect(await manageOrganizationTime('other', publish, ports)).toEqual({ status: 'forbidden' })
  expect(await manageOrganizationTime('boss', publish, ports)).toEqual({ status: 'saved' })
  expect(await manageOrganizationTime('boss', publish, ports)).toEqual({ status: 'saved' })
  expect(writes).toBe(1)
  const changed = { ...period, plan: { ...period.plan, version: 'v2' } }
  expect(await manageOrganizationTime('boss', { ...publish, period: changed }, ports)).toEqual({
    status: 'conflict',
  })
  const current = await manageOrganizationTime('boss', read, ports)
  if (current.status !== 'ok' || !current.review) throw Error('missing review')
  const review = {
    ...scope,
    action: 'review' as const,
    decision: 'approved' as const,
    key: current.review.key,
  }
  expect(await manageOrganizationTime('boss', review, { ...ports, now: t(21) })).toEqual({
    status: 'conflict',
  })
  expect(
    await manageOrganizationTime(subject, { ...review, expectedSubject: subject }, ports),
  ).toEqual({ status: 'forbidden' })
  expect(await manageOrganizationTime('boss', { ...review, key: 'stale' }, ports)).toEqual({
    status: 'conflict',
  })
  expect(await manageOrganizationTime('boss', review, ports)).toEqual({ status: 'saved' })
  expect(await manageOrganizationTime('boss', review, ports)).toEqual({ status: 'saved' })
  expect(await manageOrganizationTime('boss', { ...review, decision: 'rejected' }, ports)).toEqual({
    status: 'conflict',
  })
  expect(writes).toBe(2)
})

test('only a committed unplanned day looks up a fresh edition, once after retries', async () => {
  const organizationId = 'organization:01234567-aaaa-aaaa-aaaa-0123456789ab'
  const read = {
    action: 'read' as const,
    organizationId,
    member: subject,
    expectedSubject: 'boss',
    date: day,
  }
  const roster = { id: organizationId, members: ['boss', subject], directOwners: ['boss'] }
  const source = evidence()
  const [period] = source.periods
  source.periods = []
  const store = {
    ...source,
    key: () => version,
    head: () => Promise.resolve(version),
    publish: () => {
      throw Error('unexpected publish')
    },
    decision: () => Promise.resolve('pending' as const),
    decide: () => {
      throw Error('unexpected review')
    },
  }
  const actions: Array<string> = []
  const run: UnitOfWork['run'] = async (work) => {
    await work({ [transactionScopeBrand]: true })
    const result = await work({ [transactionScopeBrand]: true })
    actions.push('committed')
    return result
  }
  const fresh = 'd'.repeat(64)
  const lookups: Array<{ from: number; until: number }> = []
  const ports = {
    unitOfWork: { run },
    isOrganization: isOrganizationId,
    ownership: () => Promise.resolve(roster),
    isMember: isAccountMember,
    mayManage: mayManageOwners,
    now: () => t(25),
    store: () => {
      actions.push('authorized')
      return Promise.resolve(store)
    },
    currentCalendar: (interval: { from: number; until: number }) => {
      actions.push('calendar')
      lookups.push(interval)
      return Promise.resolve({ status: 'ok' as const, version: fresh })
    },
  }
  const result = await operateOrganizationTime('boss', read, ports)
  expect(v.parse(organizationTimeContract.output, result)).toMatchObject({
    status: 'ok',
    period: null,
    calendarVersion: fresh,
    summary: { status: 'missing-plan' },
  })
  expect(actions).toEqual(['authorized', 'authorized', 'committed', 'calendar'])
  expect(lookups).toEqual([span(0, 24)])
  for (const currentCalendar of [
    () => Promise.reject(Error('offline')),
    () => Promise.resolve({ status: 'invalid' as const }),
  ]) {
    expect(await operateOrganizationTime('boss', read, { ...ports, currentCalendar })).toEqual({
      ...result,
      calendarVersion: null,
    })
  }
  let attempt = 0
  const denied = await operateOrganizationTime('boss', read, {
    ...ports,
    ownership: () => Promise.resolve(++attempt === 1 ? roster : { ...roster, directOwners: [] }),
  })
  expect(denied).toEqual({ status: 'forbidden' })
  expect(
    await operateOrganizationTime('boss', read, {
      ...ports,
      ownership: () => Promise.resolve({ ...roster, id: 'other' }),
    }),
  ).toEqual({ status: 'forbidden' })
  await expect(
    operateOrganizationTime('boss', read, {
      ...ports,
      unitOfWork: {
        run: async (work) => {
          await work({ [transactionScopeBrand]: true })
          throw Error('commit failed')
        },
      },
    }),
  ).rejects.toThrow('commit failed')
  store.periods = [period]
  expect(await operateOrganizationTime('boss', read, ports)).toMatchObject({
    status: 'ok',
    calendarVersion: version,
    period,
  })
  expect(
    await operateOrganizationTime(
      'boss',
      {
        ...read,
        action: 'publish',
        expectedVersion: null,
        period,
      },
      ports,
    ),
  ).toEqual({ status: 'saved' })
  expect(lookups).toEqual([span(0, 24)])
})
