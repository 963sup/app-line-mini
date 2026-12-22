/*
# 每日工時候選

## Purpose

核對每一毫秒的候選歸類。

```ts
assessWorkDay(input) // → normal time only within both quotas and scheduled segments, all other valid milliseconds counted once as candidates
```

## Scope

同一來源當地日的觀測、可扣休息與已解析班段。

## Laws

### HUMAN-WORK-01

每個有效毫秒消耗每日和週期額度，額度內且在班段者才是正常工時，其餘只列一次候選。

## Authority

Workforce 工時候選政策與已確認班表。

## Invariants

正常與候選之和等於有效工時，重送和重疊扣除均不重計。

## State Transitions

已結束的觀測才進入計算。

## Edge Cases

空班段、跨額度、逆序、重複與零額度。

## Counterexamples

先計班內再套上限會忽略早到已消耗的額度。

## Known Limitations

以短整數時間軸逐毫秒驗證。切日及資料授權另驗。

## Unresolved Design Decisions

薪資與補休由後續審核決定。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { assessWorkDay } from '../../../src/contexts/operations/domain/workforce-working-time-assessment.service.ts'

type Sample = Parameters<typeof assessWorkDay>[0]
const histories: Array<Sample> = []
const span = (from: number, until: number) => ({ from, until })
for (const attendance of [[], [span(0, 8)], [span(4, 8), span(1, 3), span(4, 6)]])
  for (const deductions of [[], [span(2, 5), span(3, 5)], [span(0, 8)]])
    for (const shifts of [[], [span(0, 8)], [span(1, 3), span(5, 7)]])
      for (const dailyLimitMs of [2, 5, 8])
        for (const periodRemainingMs of [-1, 0, 3, 8])
          histories.push({ attendance, deductions, shifts, dailyLimitMs, periodRemainingMs })
for (const key of ['attendance', 'deductions', 'shifts'] as const)
  histories.push({ ...histories[0], [key]: [span(2, 1)] })
const id = 'HUMAN-WORK-01'
oracleProperty<Sample, unknown>({
  id,
  law: {
    statement: 'Every worked tick consumes both limits and belongs to exactly one class.',
    authority: 'Workforce working time policy',
    limits: 'One resolved day of short synthetic intervals.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-working-time-assessment.service.ts#assessWorkDay',
  ],
  histories,
  label: (sample) => JSON.stringify(sample),
  model: ({ attendance, deductions, shifts, dailyLimitMs, periodRemainingMs }) => {
    if ([...attendance, ...deductions, ...shifts].some((s) => s.from > s.until)) return null
    const result = {
      observedMs: 0,
      deductedMs: 0,
      workedMs: 0,
      regularMs: 0,
      overtimeCandidateMs: 0,
    }
    for (let tick = 0; tick < 8; tick++) {
      const covers = (s: { from: number; until: number }) => s.from <= tick && tick < s.until
      if (!attendance.some(covers)) continue
      result.observedMs++
      if (deductions.some(covers)) {
        result.deductedMs++
        continue
      }
      result.workedMs++
      if (
        shifts.some(covers) &&
        result.workedMs <= dailyLimitMs &&
        result.workedMs <= periodRemainingMs
      )
        result.regularMs++
      else result.overtimeCandidateMs++
    }
    return result
  },
  driver(input, observe) {
    let value: unknown
    try {
      value = assessWorkDay(input) ?? null
    } catch (error) {
      value = { thrown: error instanceof Error ? error.name : 'unknown' }
    }
    observe('result', value)
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    { name: 'missing assessment', law: id, history: { enumerated: 1 }, corrupt: () => [] },
  ],
})
