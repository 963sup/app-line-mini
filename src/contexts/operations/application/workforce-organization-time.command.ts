import { permitsWorkManagement } from '../domain/workforce-working-time-organization.policy.ts'
import { resolveSchedule } from '../domain/workforce-scheduling-schedule.aggregate.ts'
import type { OrganizationTimeInput, WorkPeriod } from '../contracts/workforce-public.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { UnitOfWork } from '../../../core/transaction/transaction-unit-of-work.core.ts'
import type { WorkEvidence } from '../ports/outbound/workforce-participation.out-port.ts'
import { assessWindow } from './workforce-working-time.query.ts'

type Decision = 'approved' | 'rejected'
type Store = WorkEvidence & {
  key: (parts: ReadonlyArray<string>) => string
  head: () => Promise<string | undefined>
  publish: (period: WorkPeriod, actor: string, now: number) => void
  decision: (key: string) => Promise<Decision | 'pending'>
  decide: (
    key: string,
    status: Decision,
    actor: string,
    date: string,
    amountMs: number,
    now: number,
  ) => void
}
const forbidden = { status: 'forbidden' } as const
const invalid = { status: 'invalid' } as const
const conflict = { status: 'conflict' } as const

function organizationDay(date: string) {
  const start = Temporal.PlainDate.from(date).toZonedDateTime('Asia/Taipei')
  return { from: start.epochMilliseconds, until: start.add({ days: 1 }).epochMilliseconds }
}

async function publish(
  store: Store,
  input: Extract<OrganizationTimeInput, { action: 'publish' }>,
  current: WorkPeriod | undefined,
  now: number,
) {
  const { period, member, expectedVersion, date, expectedSubject } = input
  const { plan } = period
  if (
    plan.subject !== member ||
    plan.days[0].date !== date ||
    (current && current.plan.days[0].date !== date)
  )
    return invalid
  const calendar = await store.calendar(plan.calendarVersion)
  if (!calendar || calendar.timeZone !== 'Asia/Taipei') return invalid
  const resolved = resolveSchedule(plan, calendar)
  if (resolved.status !== 'ok' || resolved.pendingSubstitutions.length) return invalid
  const start = Temporal.PlainDate.from(date)
  const occupied = new Set(
    store.periods.filter((p) => p !== current).flatMap((p) => p.plan.days.map((day) => day.date)),
  )
  for (const [i, day] of plan.days.entries()) {
    if (day.date !== start.add({ days: i }).toString() || occupied.has(day.date)) return conflict
  }
  if (current && current.plan.version === plan.version)
    return JSON.stringify(current) === JSON.stringify(period)
      ? ({ status: 'saved' } as const)
      : conflict
  if (
    (current?.plan.version ?? null) !== expectedVersion ||
    (!current && store.periods.length >= 100)
  )
    return conflict
  store.publish(period, expectedSubject, now)
  return { status: 'saved' } as const
}

/** Only the organization owner can publish or review. The member receipt uses an independent read path. */
export async function manageOrganizationTime(
  actor: string,
  input: OrganizationTimeInput,
  ports: {
    organization: boolean
    authority: () => Promise<{ owner: boolean; member: boolean }>
    store: () => Promise<Store>
    now: number
  },
) {
  const { organizationId, member, date, action } = input
  if (actor !== input.expectedSubject || !ports.organization) return forbidden
  if (
    !permitsWorkManagement({
      ...(await ports.authority()),
      organization: ports.organization,
      self: actor === member,
      review: action === 'review',
    })
  )
    return forbidden
  let interval
  try {
    interval = organizationDay(date)
  } catch {
    return invalid
  }
  if (interval.from < 0) return invalid
  const store = await ports.store()
  const matches = store.periods.filter((p) => p.plan.days.some((day) => day.date === date))
  if (matches.length > 1 || store.periods.some((p) => p.plan.subject !== member)) return conflict
  const current = matches.at(0)
  if (action === 'publish') return publish(store, input, current, ports.now)
  const summary = await assessWindow(member, interval.from, interval.until, store)
  const day = summary.status === 'calculated' ? summary.days[0] : undefined
  const key =
    day && day.overtimeCandidateMs > 0 && interval.until <= ports.now
      ? store.key([organizationId, member, date, JSON.stringify(day)])
      : undefined
  const review = key ? { key, status: await store.decision(key) } : null
  if (action === 'read')
    return {
      status: 'ok',
      period: current ?? null,
      calendarVersion: (await store.head()) ?? null,
      summary,
      review,
    } as const
  if (!review || !day || review.key !== input.key) return conflict
  if (review.status === 'pending')
    store.decide(review.key, input.decision, actor, date, day.overtimeCandidateMs, ports.now)
  else if (review.status !== input.decision) return conflict
  return { status: 'saved' } as const
}

type Roster = {
  id: string
  members: ReadonlyArray<string>
  directOwners: ReadonlyArray<string>
}

/** Recheck the roster on every attempt. An authorized read without a plan can request
 * a default calendar edition only after the transaction completes.
 */
export async function operateOrganizationTime(
  actor: string,
  input: OrganizationTimeInput,
  ports: {
    unitOfWork: UnitOfWork
    isOrganization: (id: string) => boolean
    ownership: (scope: TransactionScope, id: string) => Promise<Roster | undefined>
    mayManage: (actor: string, roster: Roster) => boolean
    isMember: (member: string, roster?: Roster) => boolean
    store: (scope: TransactionScope, organizationId: string, member: string) => Promise<Store>
    currentCalendar: (day: {
      from: number
      until: number
    }) => Promise<{ status: 'ok'; version: string } | { status: 'invalid' | 'not-found' }>
    now: () => number
  },
) {
  const { organizationId, member } = input
  const result = await ports.unitOfWork.run((scope) =>
    manageOrganizationTime(actor, input, {
      organization: ports.isOrganization(organizationId),
      authority: async () => {
        const roster = await ports.ownership(scope, organizationId)
        return {
          owner: !!roster && roster.id === organizationId && ports.mayManage(actor, roster),
          member: ports.isMember(member, roster),
        }
      },
      store: () => ports.store(scope, organizationId, member),
      now: ports.now(),
    }),
  )
  if (result.status !== 'ok' || result.period) return result
  try {
    const calendar = await ports.currentCalendar(organizationDay(input.date))
    return { ...result, calendarVersion: calendar.status === 'ok' ? calendar.version : null }
  } catch {
    // A stale head cannot stand in for the current edition. Pinned editions remain available.
    return { ...result, calendarVersion: null }
  }
}
