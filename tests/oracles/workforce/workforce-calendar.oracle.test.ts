/*
# 參與時段的當地日曆

## Purpose

以指定時區及版本標記參與時段，保留資料缺漏。

```ts
calendarSegments(input, edition) // → local-day segment durations sum to original observation
calendarSegments(observation, editionWithConflictingEventIds) // → rejects conflicting identity
```

## Scope

一筆觀測及一份日曆，日期涵蓋範圍包含首尾。

## Laws

### HUMAN-CALENDAR-01

按當地日期切割後總時長守恆。相同事件重送只列一次，身分衝突拒絕，未涵蓋與無事件可區分。

## Authority

Resource Human 人力領域模型與時段運算。

## Invariants

版本及來源隨結果保留。節慶不轉為法定假日。

## State Transitions

同一觀測可套用不同版本，不回寫觀測。

## Edge Cases

閏日、午夜、夏令時間、跳日、未結束時段及錯誤時區。

## Counterexamples

以固定 24 小時推算紐約春季換日會多算一小時。

## Known Limitations

測試選定時區與日期，不認定工時或給付，不涉及持久化。

## Unresolved Design Decisions

外部同步與版本保存由後續流程決定。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { calendarSegments } from '../../../src/contexts/operations/domain/workforce-scheduling-calendar.service.ts'

type Edition = Parameters<typeof calendarSegments>[1]
type Span = Parameters<typeof calendarSegments>[0]
type Row = [string, number, number, Edition['events'] | null]
type Sample = { label: string; span: Span; edition: Edition; rows?: Array<Row> }
const date = '2026-12-25'
const event = { id: 'x', date, name: 'A', category: 'public-holiday' } as const
const festival = { ...event, id: 'y', name: 'B', category: 'observance' } as const
const base: Edition = {
  calendarId: 'tw',
  source: 'sample',
  version: '1',
  timeZone: 'Asia/Taipei',
  firstDay: date,
  lastDay: date,
  events: [event, festival, event],
}
const m = Date.parse('2026-12-24T16:00Z')
const span = { from: m - 1, until: m + 1 }
const histories: Array<Sample> = [
  {
    label: 'midnight',
    span,
    edition: base,
    rows: [
      ['2026-12-24', m - 1, m, null],
      [date, m, m + 1, [event, festival]],
    ],
  },
  {
    label: 'revision',
    span,
    edition: { ...base, version: '2', events: [], firstDay: '2026-12-24' },
    rows: [
      ['2026-12-24', m - 1, m, []],
      [date, m, m + 1, []],
    ],
  },
  {
    label: 'outside',
    span: { from: m + 86400000, until: m + 86400001 },
    edition: base,
    rows: [['2026-12-26', m + 86400000, m + 86400001, null]],
  },
  { label: 'empty', span: { from: m, until: m }, edition: base, rows: [] },
]
for (const [timeZone, day, next, start, hours] of [
  ['America/New_York', '2026-03-08', '2026-03-09', '2026-03-08T05:00Z', 23],
  ['America/New_York', '2026-11-01', '2026-11-02', '2026-11-01T04:00Z', 25],
  ['Pacific/Apia', '2011-12-29', '2011-12-31', '2011-12-29T10:00Z', 24],
  ['UTC', '2024-02-29', '2024-03-01', '2024-02-29T00:00Z', 24],
] as const) {
  const from = Date.parse(start),
    cut = from + hours * 3600000
  const edition = { ...base, timeZone, firstDay: day, lastDay: next, events: [] }
  histories.push(
    {
      label: day,
      span: { from, until: cut + 1 },
      edition,
      rows: [
        [day, from, cut, []],
        [next, cut, cut + 1, []],
      ],
    },
    { label: day + ' exact', span: { from, until: cut }, edition, rows: [[day, from, cut, []]] },
  )
}
const invalid: Array<Partial<Edition>> = [
  { source: ' ' },
  { calendarId: '' },
  { version: '' },
  { timeZone: 'bad/zone' },
  { firstDay: '2026-02-29' },
  { lastDay: '2026-12-32' },
  { firstDay: '2026-12-26', events: [] },
  { events: [{ ...event, id: '' }] },
  { events: [{ ...event, name: '  ' }] },
  { events: [{ ...event, date: '2026-12-24' }] },
  { events: [{ ...event, date: '2026-12-26' }] },
  { firstDay: '2026-01-01', events: [{ ...event, date: '2026-02-29' }] },
  { events: [event, { ...event, name: 'X' }] },
  { events: [event, { ...event, category: 'day-off' }] },
  { events: [event, { ...event, date: '2026-12-26' }], lastDay: '2026-12-26' },
]
for (const patch of invalid)
  histories.push({ label: JSON.stringify(patch), span, edition: { ...base, ...patch } })
for (const bad of [
  { from: m },
  { from: m, until: m - 1 },
  { from: -1, until: 0 },
  { from: NaN, until: m },
  { from: m, until: 253402300800000 },
  { from: 253402300800000, until: 253402300800001 },
])
  histories.push({ label: JSON.stringify(bad), span: bad, edition: base })
// A failed observation read must not look like a malformed calendar date.
const unreadable = 'unreadable observation'
histories.push({ label: unreadable, span, edition: base })
const id = 'HUMAN-CALENDAR-01'
oracleProperty<Sample, unknown>({
  id,
  law: {
    statement: 'Local dates preserve coverage, event identity and elapsed time.',
    authority: 'Resource Human',
    limits: 'Synthetic editions.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-scheduling-calendar.service.ts#calendarSegments',
  ],
  histories,
  label: (s) => s.label,
  model: ({ label, edition, span: observation, rows }) => {
    if (label === unreadable) return { thrown: 'TypeError' }
    if (!rows) return { status: 'invalid' }
    const { calendarId, source, version, timeZone } = edition
    return {
      status: 'ok',
      calendarId,
      source,
      version,
      timeZone,
      durationMs: (observation.until ?? 0) - observation.from,
      segments: rows.map(([key, from, until, events]) => ({ date: key, from, until, events })),
    }
  },
  driver({ label, span: observation, edition }, observe) {
    const input =
      label === unreadable
        ? {
            get from(): number {
              throw new TypeError('read failed')
            },
            until: m,
          }
        : observation
    let result: unknown
    try {
      result = calendarSegments(Object.freeze(input), edition)
    } catch (error) {
      result = { thrown: error instanceof Error ? error.name : 'unknown' }
    }
    observe('result', result)
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [{ name: 'lost midnight', law: id, history: { enumerated: 0 }, corrupt: () => [] }],
})
