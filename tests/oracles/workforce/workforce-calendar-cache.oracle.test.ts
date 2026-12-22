/*
# 台灣假日快取讀取

## Purpose

明確指定的版本只讀歷史，未指定版本依時效判定。

```ts
calendarLookup(version, head, now) // → specified valid version never fetches remotely
calendarLookup(undefined, freshHead, now) // → uses existing version within six hours
```

## Scope

公開台灣日曆單一指標的讀取選擇。

## Laws

### HUMAN-CALENDAR-CACHE-01

指定合法版本永不轉往線上。未指定時，六小時內使用現有版本，屆期帶原修訂序號更新。無指標從零開始。

## Authority

Human 參與日曆的快取與版本契約。

## Invariants

版本不受當前指標影響，時鐘倒退拒絕讀取最新版本。

## State Transitions

到期即更新，更新時由持久層驗證修訂序號。

## Edge Cases

毫秒邊界、錯誤版本與無效時鐘。

## Counterexamples

恰滿六小時仍沿用舊版本會延遲更新。

## Known Limitations

交易與網路另以模擬器驗證。

## Unresolved Design Decisions

六小時為初始快取設定。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { calendarLookup } from '../../../src/contexts/operations/domain/workforce-scheduling-calendar-cache.service.ts'

const current = { version: 'a'.repeat(64), refreshedAt: 1, revision: 7 }
const pin = 'b'.repeat(64)
const invalid = { kind: 'invalid' }
const histories = []
for (const head of [undefined, current]) {
  for (const now of [-1, 0, 1, 21600000, 21600001, 21600002, NaN]) {
    for (const version of [pin, '', '../x', 'g'.repeat(64), pin.slice(1), pin + 'a']) {
      histories.push({
        head,
        now,
        version,
        expected: version === pin ? { kind: 'snapshot', version: pin } : invalid,
      })
    }
    const expected = ![0, 1, 21600000, 21600001, 21600002].includes(now)
      ? invalid
      : !head
        ? { kind: 'refresh', revision: 0 }
        : now === 0
          ? invalid
          : [1, 21600000].includes(now)
            ? { kind: 'snapshot', version: current.version }
            : { kind: 'refresh', revision: 7 }
    histories.push({ head, now, version: undefined, expected })
  }
}
const id = 'HUMAN-CALENDAR-CACHE-01'
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Pin or refresh using a six-hour exclusive deadline.',
    authority: 'Resource Human',
    limits: 'Validated head.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-scheduling-calendar-cache.service.ts#calendarLookup',
  ],
  histories,
  label: (s) => [s.head?.revision, String(s.now), String(s.version)].join('/'),
  model: (s) => s.expected,
  driver(s, observe) {
    let outcome: unknown
    try {
      outcome = calendarLookup(s.version, s.head, s.now)
    } catch {
      outcome = 'unexpected throw'
    }
    observe('result', outcome)
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [{ name: 'lost decision', law: id, history: { enumerated: 0 }, corrupt: () => [] }],
})
