import { UserName } from '@/interfaces/app/query/query-user-name.view'
import { is } from 'valibot'
import {
  breakRuleSchema,
  scheduleDayKind,
} from '../../../../../contexts/operations/contracts/workforce-working-time.schema'
import { NativeSelect } from '@/interfaces/shadcn/components/ui/native-select'
import { formatDuration } from '@/interfaces/app/i18n/i18n-formatting.model'
import { workforceKeys } from '../workforce-operations.model'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { organizationTime } from '../../../../../contexts/operations/adapters/inbound/functions/workforce/time/organization-time.functions'
import { refreshFamilies } from '../../../query/query-refresh.model'
import type { OrganizationTimeInput } from '../../../../../contexts/operations/contracts/workforce-time-organization-time.contract'

type Target = { organizationId: string; expectedSubject: string; member: string; date: string }
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(Date.now())
const minute = 60000
const local = (ms: number) => new Date(ms + 8 * 3600000).toISOString()

export function OrganizationTime({
  organizationId,
  subject,
}: {
  organizationId: string
  subject: string
}) {
  const [target, setTarget] = useState<Target>({
    organizationId,
    expectedSubject: subject,
    member: subject,
    date: today(),
  })
  const query = useQuery({
    queryKey: [...workforceKeys.time(subject, organizationId), target],
    gcTime: 0,
    queryFn: ({ signal }) => organizationTime({ signal, data: { ...target, action: 'read' } }),
  })
  if (target.member === subject && query.data?.status === 'forbidden') return null
  return (
    <section className="grid gap-4 ui-panel-spacious">
      <h3 className="font-semibold">{m.org_time_title()}</h3>
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          const member = formText(fields.get('member')).trim()
          const date = formText(fields.get('date'))
          if (member === target.member && date === target.date) void query.refetch()
          else setTarget({ organizationId, expectedSubject: subject, member, date })
        }}
      >
        <label>
          {m.member_id()}
          <Input name="member" required maxLength={128} defaultValue={subject} />
        </label>
        <label>
          {m.date()}
          <Input type="date" name="date" required defaultValue={target.date} />
        </label>
        <Button type="submit">{m.load()}</Button>
      </form>
      {query.isPending ? (
        <p role="status">{m.human_loading()}</p>
      ) : query.isError ? (
        <p role="alert">{m.work_time_unavailable()}</p>
      ) : query.data.status === 'ok' ? (
        <WorkDay
          key={JSON.stringify([target, query.data.period?.plan.version])}
          target={target}
          data={query.data}
        />
      ) : (
        <p role="alert">{m.human_denied()}</p>
      )}
    </section>
  )
}

type Result = Extract<Awaited<ReturnType<typeof organizationTime>>, { status: 'ok' }>
function WorkDay({ target, data }: { target: Target; data: Result }) {
  const { period, summary, review } = data
  const { member, date, expectedSubject } = target
  const day = period?.plan.days.find((d) => d.date === date)
  const [kind, setKind] = useState<string>(day?.kind ?? 'working-day')
  const [invalid, setInvalid] = useState(false)
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: (input: OrganizationTimeInput) => organizationTime({ data: input }),
    retry: false,
    networkMode: 'always',
    gcTime: 0,
    // A missing response cannot establish whether the transaction committed.
    onSettled: (_, __, input) => refreshFamilies(client, workforceKeys.timeViews(input)),
  })
  const item = summary.status === 'calculated' ? summary.days[0] : undefined
  const schedule = day?.shifts
    .map(
      (s) =>
        local(s.from).slice(11, 16) +
        '-' +
        (local(s.until).slice(0, 10) === date ? local(s.until).slice(11, 16) : '24:00'),
    )
    .join(', ')
  const decide = (decision: 'approved' | 'rejected') => {
    if (review) mutation.mutate({ ...target, action: 'review', decision, key: review.key })
  }
  return (
    <>
      <p className="break-all font-medium">
        {date} · <UserName id={member} />
      </p>
      {item ? (
        <dl className="grid grid-cols-[1fr_auto] gap-2 tabular-nums">
          <dt>{m.work_time_worked()}</dt>
          <dd>{formatDuration(item.workedMs)}</dd>
          <dt>{m.work_time_normal()}</dt>
          <dd>{formatDuration(item.regularMs)}</dd>
          <dt>{m.work_time_candidate()}</dt>
          <dd>{formatDuration(item.overtimeCandidateMs)}</dd>
          <dt>{m.work_time_period()}</dt>
          <dd>
            {formatDuration(item.periodWorkedMs)} / {formatDuration(item.periodLimitMs)}
          </dd>
        </dl>
      ) : (
        <p>
          {summary.status === 'missing-plan' ? m.work_time_missing() : m.work_time_incomplete()}
        </p>
      )}
      {review && (
        <div className="flex flex-wrap gap-2">
          {review.status === 'pending' ? (
            member === expectedSubject ? (
              <p>{m.org_time_self()}</p>
            ) : (
              <>
                <Button disabled={mutation.isPending} onClick={() => decide('approved')}>
                  {m.approve()}
                </Button>
                <Button
                  disabled={mutation.isPending}
                  variant="outline"
                  onClick={() => decide('rejected')}
                >
                  {m.reject()}
                </Button>
              </>
            )
          ) : (
            <p>{review.status === 'approved' ? m.org_time_approved() : m.org_time_rejected()}</p>
          )}
        </div>
      )}
      <form
        className="grid gap-3 border-t pt-3"
        onSubmit={(e) => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          const field = (key: string) => formText(fields.get(key)).trim()
          const breakRule = fields.get('breakRule')
          if (!is(scheduleDayKind, kind) || !is(breakRuleSchema, breakRule)) {
            setInvalid(true)
            return
          }
          const start = Date.parse(date + 'T00:00:00+08:00')
          const spans =
            kind === 'working-day'
              ? field('shifts')
                  .split(',')
                  .map((s) =>
                    s
                      .trim()
                      .split('-')
                      .map((time) => Date.parse(date + 'T' + time + ':00+08:00')),
                  )
              : []
          if (spans.some((s) => s.length !== 2 || !s.every(Number.isFinite) || s[0] >= s[1])) {
            setInvalid(true)
            return
          }
          setInvalid(false)
          const count = period?.plan.days.length ?? Number(field('count'))
          const days = Array.from({ length: count }, (_, i) => {
            const prior = period?.plan.days[i]
            if (prior && prior.date !== date) return prior
            const offset = prior ? 0 : i * 86400000
            return {
              date: local(start + offset).slice(0, 10),
              kind,
              shifts: spans.map(([from, until]) => ({
                from: from + offset,
                until: until + offset,
              })),
            }
          })
          const version = crypto.randomUUID()
          mutation.mutate({
            ...target,
            date: days[0].date,
            action: 'publish',
            expectedVersion: period?.plan.version ?? null,
            period: {
              attendanceRule: 'closed-sessions',
              breakRule,
              policyVersion: version,
              dailyLimitMs: Number(field('daily')) * minute,
              periodLimitMs: Number(field('period')) * minute,
              plan: {
                subject: member,
                version,
                calendarId: 'zh-tw.taiwan#holiday@group.v.calendar.google.com',
                calendarVersion: field('calendar'),
                holidays: period?.plan.holidays ?? [],
                days,
              },
            },
          })
        }}
      >
        <p className="text-sm text-muted-foreground">
          {period ? m.org_time_edit() : m.org_time_new()}
        </p>
        {period ? (
          <p>
            {period.plan.days[0].date} – {period.plan.days.at(-1)?.date}
          </p>
        ) : (
          <label>
            {m.org_time_days()}
            <Input type="number" min={1} max={366} required name="count" defaultValue={1} />
          </label>
        )}
        <label>
          {m.org_time_kind()}
          <NativeSelect value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="working-day">{m.work_time_workday()}</option>
            <option value="rest-day">{m.work_time_rest()}</option>
            <option value="regular-day-off">{m.work_time_off()}</option>
          </NativeSelect>
        </label>
        {kind === 'working-day' && (
          <label>
            {m.org_time_shifts()}
            <Input
              required
              name="shifts"
              defaultValue={schedule}
              placeholder="09:00-12:00, 13:00-18:00"
            />
          </label>
        )}
        <label>
          {m.org_time_daily()}
          <Input
            type="number"
            name="daily"
            min={0}
            max={1440}
            required
            defaultValue={period ? period.dailyLimitMs / minute : undefined}
          />
        </label>
        <label>
          {m.org_time_period()}
          <Input
            type="number"
            name="period"
            min={0}
            required
            defaultValue={period ? period.periodLimitMs / minute : undefined}
          />
        </label>
        <label>
          {m.org_time_break()}
          <NativeSelect required name="breakRule" defaultValue={period?.breakRule ?? ''}>
            <option disabled value="">
              —
            </option>
            <option value="paid">{m.org_time_paid()}</option>
            <option value="deduct-closed">{m.org_time_deduct()}</option>
          </NativeSelect>
        </label>
        <label>
          {m.org_time_calendar()}
          <Input
            name="calendar"
            required
            pattern="[a-f0-9]{64}"
            defaultValue={period?.plan.calendarVersion ?? data.calendarVersion ?? ''}
          />
        </label>
        <Button type="submit" disabled={mutation.isPending}>
          {m.save()}
        </Button>
      </form>
      {(invalid || mutation.isError || mutation.data) && (
        <p role="status">
          {invalid
            ? m.org_time_invalid()
            : mutation.isError
              ? m.work_time_unavailable()
              : mutation.data?.status === 'saved'
                ? m.human_saved()
                : mutation.data?.status === 'forbidden'
                  ? m.human_denied()
                  : mutation.data?.status === 'conflict'
                    ? m.human_conflict()
                    : m.org_time_invalid()}
        </p>
      )}
    </>
  )
}
