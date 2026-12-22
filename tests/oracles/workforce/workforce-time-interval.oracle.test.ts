/*
# 參與時段集合

## Purpose

同一人、同一範圍的觀測時段可合併、求交集、扣除及切割。

```ts
partitionIntervals(a, 'union', b, cuts) // → each millisecond counted once, cuts preserve duration
intervalDuration(unclosedSpan) // → no valid duration
```

## Scope

以毫秒計算已結束時段，呼叫端指定切點。

## Laws

### HUMAN-TIME-01

每毫秒依集合關係最多計入一次，切割不改變總長。未結束、逆序或越界輸入不得產出部分結果。

## Authority

Resource Human 人力領域模型的時段運算規則。

## Invariants

半開區間相接不重疊，重送與順序不影響結果。

## State Transitions

開放觀測保留到結束後才能計算。

## Edge Cases

涵蓋空集合、零長度、重複扣除、台北午夜及日期上限。

## Counterexamples

重複扣除同一毫秒會低估時長。

## Known Limitations

不推定班表、休息資格、工時或給付。

## Unresolved Design Decisions

法定工作日邊界由後續政策定義。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  intervalDuration,
  partitionIntervals,
} from '../../../src/contexts/operations/domain/workforce-working-time-time-interval.vo.ts'

type Span = { from: number; until?: number }
type Sample = { a: Array<Span>; b: Array<Span>; cuts: Array<number> }
const operations = ['union', 'intersection', 'difference'] as const
const histories: Array<Sample> = [{ a: [], b: [], cuts: [] }]
const midnight = Date.parse('2026-12-25T00:00:00+08:00')
for (const start of [0, midnight - 2, 8640000000000000 - 4]) {
  const spans: Array<Span> = []
  for (let i = start; i <= start + 4; i++)
    for (let j = i; j <= start + 4; j++) spans.push({ from: i, until: j })
  for (const x of spans)
    for (const y of spans) {
      histories.push({ a: [x], b: [y], cuts: [] })
      histories.push({ a: [y, x, y], b: [x, x], cuts: [start + 2, start + 2, start + 1] })
    }
}
const valid = { from: 0, until: 4 }
for (const bad of [-1, 0.5, 8640000000000001, Number.MAX_SAFE_INTEGER + 1]) {
  histories.push({ a: [valid], b: [], cuts: [bad] })
  histories.push({ a: [{ from: bad, until: bad }], b: [], cuts: [] })
  histories.push({ a: [valid], b: [{ from: 0, until: bad }], cuts: [] })
}
for (const span of [
  { from: 1 },
  { from: 3, until: 2 },
  { from: 0.5, until: 2 },
  { from: -1, until: 1 },
])
  histories.push({ a: [valid, span], b: [], cuts: [] })
const id = 'HUMAN-TIME-01'
oracleProperty<Sample, unknown>({
  id,
  law: {
    statement: 'Exact millisecond membership is preserved across partitions.',
    authority: 'Resource Human',
    limits: 'Short synthetic spans.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-working-time-time-interval.vo.ts#isParticipationTime',
    'src/contexts/operations/domain/workforce-working-time-time-interval.vo.ts#intervalDuration',
    'src/contexts/operations/domain/workforce-working-time-time-interval.vo.ts#partitionIntervals',
  ],
  histories,
  label: (sample) => JSON.stringify(sample),
  model: ({ a, b, cuts }) => {
    const validTime = (n: number) => n >= 0 && new Date(n).getTime() === n
    const durations = [...a, ...b].map(({ from, until }) =>
      until !== undefined && validTime(from) && validTime(until) && until >= from
        ? until - from
        : null,
    )
    const results = operations.map((op) => {
      if (durations.includes(null) || !cuts.every(validTime)) return { status: 'invalid' }
      function ticks(spans: Array<Span>) {
        const set = new Set<number>()
        for (const { from, until } of spans) for (let n = from; n < (until ?? from); n++) set.add(n)
        return set
      }
      const x = ticks(a),
        y = ticks(b)
      const kept = [...new Set([...x, ...y])]
        .filter((n) => op === 'union' || (op === 'intersection' ? x.has(n) && y.has(n) : !y.has(n)))
        .sort((l, r) => l - r)
      const segments: Array<{ from: number; until: number }> = []
      for (const n of kept) {
        const last = segments.at(-1)
        if (last && last.until === n && !cuts.includes(n)) last.until++
        else segments.push({ from: n, until: n + 1 })
      }
      return { status: 'ok', segments, durationMs: kept.length }
    })
    return { durations, results }
  },
  driver({ a, b, cuts }, observe) {
    observe('result', {
      durations: [...a, ...b].map((s) => intervalDuration(s) ?? null),
      results: operations.map((op) => partitionIntervals(a, op, b, cuts)),
    })
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    { name: 'missing partition', law: id, history: { enumerated: 1 }, corrupt: () => [] },
  ],
})
