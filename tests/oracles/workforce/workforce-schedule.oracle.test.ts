/*
# 個人排班與國定假日

## Purpose

區分原班表、有效應工作時段和待補假日期。

```ts
resolveSchedule(plan, calendar) // → no normal segments on rest days
resolveSchedule(invalidTransferPlan, calendar) // → rejects transfer without effective agreement
```

## Scope

單一人員、班表版本與已驗證的日曆版本。由來源確認適用假日與個別約定。

## Laws

### HUMAN-SCHEDULE-01

工作日有正長度且不重疊的當地班段。休息日與例假不排正常工作。調移恢復原工作日，補假保留原休假性質。每個目標工作日只承接一日，無有效約定不得移動。

## Authority

Human 排班模型及勞動部國定假日調移與補假說明。

## Invariants

保留原班段、個別同意依據及來源版本。重排輸入不影響有效日期。

## State Transitions

原工作日遇適用假日免出勤。休息日與例假遇假日先列待補，指定別的工作日後解除待補。

## Edge Cases

相鄰班段、午夜、時區跳日、重複日期、錯誤版本及跨人員約定。

## Counterexamples

直接用星期六代表休息日會誤判輪班人員。把所有補假視為調移會使例假變成工作日。

## Known Limitations

不驗證同意文件真偽、排班發布權限、週期合規或薪資。

## Unresolved Design Decisions

班表持久化及發布流程另定。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { resolveSchedule } from '../../../src/contexts/operations/domain/workforce-scheduling-schedule.aggregate.ts'

type Plan = Parameters<typeof resolveSchedule>[0]
type Edition = Parameters<typeof resolveSchedule>[1]
type Day = Plan['days'][number]
type Holiday = Plan['holidays'][number]
type Case = { label: string; plan: Plan; calendar: Edition; expected: unknown }
const histories: Array<Case> = []
const x = '2026-12-25',
  y = '2026-12-26',
  z = '2026-12-27'
const midnight = Date.parse('2026-12-25T00:00+08:00')
const hour = 3600000
const block = (a: number, b: number) => ({ from: midnight + a * hour, until: midnight + b * hour })
const first: Day = { date: x, kind: 'working-day', shifts: [block(9, 12), block(13, 18)] }
const second: Day = { date: y, kind: 'working-day', shifts: [block(32, 36)] }
const event = { id: 'a', date: x, name: 'A', category: 'public-holiday' } as const
const edition: Edition = {
  calendarId: 'tw',
  source: 'fixture',
  version: 'v',
  timeZone: 'Asia/Taipei',
  firstDay: x,
  lastDay: z,
  events: [event, { ...event, date: z, id: 'b' }],
}
const identity = { subject: 'u', version: 's', calendarId: 'tw', calendarVersion: 'v' }
const base: Plan = { ...identity, days: [first, second], holidays: [] }
const original = { date: x, eventId: 'a', basisId: 'confirmed' }
const consent = { kind: 'transfer', to: y, subject: 'u', agreementId: 'ok' } as const
function row(day: Day, hours: number, source?: Holiday, holiday?: Holiday) {
  return {
    date: day.date,
    baseKind: day.kind,
    baseShifts: day.shifts,
    original: source,
    holiday,
    kind: holiday ? 'public-holiday' : day.kind,
    expected: holiday ? [] : day.shifts,
    expectedMs: hours * hour,
  }
}
function ok(days: ReadonlyArray<unknown>, pendingSubstitutions: ReadonlyArray<string> = []) {
  return { status: 'ok', ...identity, timeZone: 'Asia/Taipei', days, pendingSubstitutions }
}
function add(
  label: string,
  patch: Partial<Plan>,
  expected: unknown = { status: 'invalid' },
  calendar = edition,
) {
  histories.push({ label, plan: { ...base, ...patch }, calendar, expected })
}
add('external only', {}, ok([row(first, 8), row(second, 4)]))
add(
  'reverse',
  { days: [second, { ...first, shifts: [...first.shifts].reverse() }] },
  ok([row(first, 8), row(second, 4)]),
)
for (const kind of ['working-day', 'rest-day', 'regular-day-off'] as const) {
  const working = kind === 'working-day'
  const day: Day = working ? first : { date: x, kind, shifts: [] }
  const days = [day, second]
  const change = { ...consent, kind: working ? ('transfer' as const) : ('substitute' as const) }
  const moved = { ...original, change }
  add(
    kind + ' original',
    { days, holidays: [original] },
    ok([row(day, 0, original, working ? original : undefined), row(second, 4)], working ? [] : [x]),
  )
  for (const order of [days, [second, day]]) {
    add(
      kind + order[0].date,
      { days: order, holidays: [moved] },
      ok([row(day, working ? 8 : 0, moved), row(second, 0, undefined, moved)]),
    )
  }
  for (const bad of [
    { subject: 'other' },
    { agreementId: ' ' },
    { to: x },
    { to: z },
    { kind: working ? ('substitute' as const) : ('transfer' as const) },
  ]) {
    add(kind + JSON.stringify(bad), {
      days,
      holidays: [{ ...original, change: { ...change, ...bad } }],
    })
  }
  add(kind + ' bad shifts', { days: [{ ...day, shifts: working ? [] : first.shifts }] })
}
const moved = { ...original, change: consent }
for (const kind of ['rest-day', 'regular-day-off'] as const)
  add(kind + ' target', { days: [first, { ...second, kind, shifts: [] }], holidays: [moved] })
const third: Day = { date: z, kind: 'working-day', shifts: [block(48, 72)] }
const other = { ...original, date: z, eventId: 'b' }
add('two claims', {
  days: [first, second, third],
  holidays: [moved, { ...other, change: consent }],
})
add('holiday target', {
  days: [first, second, third],
  holidays: [{ ...moved, change: { ...consent, to: z } }, other],
})
add(
  'two pending',
  {
    days: [
      { ...third, kind: 'rest-day', shifts: [] },
      { ...first, kind: 'regular-day-off', shifts: [] },
    ],
    holidays: [original, other],
  },
  ok(
    [
      row({ ...first, kind: 'regular-day-off', shifts: [] }, 0, original),
      row({ ...third, kind: 'rest-day', shifts: [] }, 0, other),
    ],
    [x, z],
  ),
)
for (const patch of [
  { subject: ' ' },
  { version: '' },
  { calendarId: 'bad' },
  { calendarVersion: 'bad' },
  { days: [] },
  { days: [first, first] },
  { holidays: [original, original] },
  { holidays: [other] },
  { holidays: [{ ...original, basisId: '' }] },
  { holidays: [{ ...original, eventId: 'b' }] },
])
  add(JSON.stringify(patch), patch)
add('observance', { holidays: [original] }, undefined, {
  ...edition,
  events: [{ ...event, category: 'observance' }],
})
add('invalid zone', {}, undefined, { ...edition, timeZone: 'BAD_ZONE' })
add('early', {}, undefined, { ...edition, firstDay: y })
add('late', {}, undefined, { ...edition, lastDay: x })
for (const date of ['2026-02-29', '2011-12-30'])
  add(date, { days: [{ date, kind: 'rest-day', shifts: [] }] }, undefined, {
    ...edition,
    firstDay: '2010-01-01',
    timeZone: 'Pacific/Apia',
  })
for (const shifts of [
  [block(1, 1)],
  [block(3, 2)],
  [block(-1, 2)],
  [block(21, 25)],
  [block(9, 12), block(11, 13)],
  [block(1, 2), block(1, 2)],
]) {
  add(JSON.stringify(shifts), { days: [{ ...first, shifts }] })
}
for (let n = 1; n < 24; n++) {
  const day = { ...first, shifts: [block(0, n), block(n, 24)] }
  add('adjacent' + n, { days: [day] }, ok([row(day, 24)]))
}
add('source failure', {}, { thrown: 'TypeError' })
const id = 'HUMAN-SCHEDULE-01'
oracleProperty<Case, unknown>({
  id,
  law: {
    statement: 'Preserve planned shifts and apply individual holidays exactly once.',
    authority: 'Resource Human',
    limits: 'Confirmed holiday facts.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-scheduling-schedule.aggregate.ts#resolveSchedule',
    'src/contexts/operations/domain/workforce-scheduling-schedule.aggregate.ts#plannedShifts',
  ],
  histories,
  label: (s) => s.label,
  model: (s) => s.expected,
  driver(s, observe) {
    let value: unknown
    try {
      const plan =
        s.label === 'source failure'
          ? {
              ...s.plan,
              days: [
                {
                  ...first,
                  get shifts(): never {
                    throw new TypeError('source unavailable')
                  },
                },
              ],
            }
          : s.plan
      value = resolveSchedule(plan, s.calendar)
    } catch (error) {
      value = { thrown: error instanceof Error ? error.name : 'unknown' }
    }
    observe('result', value)
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [{ name: 'lost day', law: id, history: { enumerated: 0 }, corrupt: () => [] }],
})
