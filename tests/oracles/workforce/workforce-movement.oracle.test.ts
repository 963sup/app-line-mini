/*
# 跨庫移動核對

## Purpose

取消和抵達只能結束同一趟移動。

```ts
matchesMovement(trip, row, changedSource) // → false when source generation differs
```

## Scope

比較本人全域移動、出發庫紀錄與請求範圍。

## Laws

### ATT-MOVE-01

移動識別碼、開始時間、來源和目的地的擁有者、儲存庫及世代必須全部相符。

## Authority

Resource Human

## Invariants

任何單一欄位不符或缺少目的地、來源與目的地同庫，均不得結束該趟移動。

## State Transitions

核對成功後才可取消或抵達。

## Edge Cases

缺少目的地，儲存庫轉移。

## Counterexamples

只比對儲存庫無法排除前一趟移動。

## Known Limitations

交易競爭另以模擬器驗證。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { matchesMovement } from '../../../src/contexts/operations/domain/workforce-movement.entity.ts'

const origin = { ownerId: 'org-a', repositoryId: 'a', ownerGeneration: 1 }
const destination = { ownerId: 'org-b', repositoryId: 'b', ownerGeneration: 2 }
const journey = { id: 'trip', from: 123, origin, destination }
const row = { id: 'trip', from: 123, destination }
const histories = [
  { name: 'match', row, source: origin },
  { name: 'older', row: { ...row, id: 'old' }, source: origin },
  { name: 'time', row: { ...row, from: 122 }, source: origin },
  { name: 'missing-local-destination', row: { id: row.id, from: 123 }, source: origin },
  { name: 'same-repository', row: { ...row, destination: origin }, source: origin },
  { name: 'missing-global-destination', row, source: origin },
  ...Object.keys(origin).flatMap((key) => [
    {
      name: 'source-' + key,
      row,
      source: { ...origin, [key]: key === 'ownerGeneration' ? 3 : 'other' },
    },
    {
      name: 'destination-' + key,
      row: {
        ...row,
        destination: { ...destination, [key]: key === 'ownerGeneration' ? 3 : 'other' },
      },
      source: origin,
    },
  ]),
]
const id = 'ATT-MOVE-01'
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Cancellation and arrival must match the same journey.',
    authority: 'Resource Human',
    limits: 'The caller authenticates the subject.',
  },
  owns: ['src/contexts/operations/domain/workforce-movement.entity.ts#matchesMovement'],
  histories,
  label: (s) => s.name,
  model: (s) => s.name === 'match',
  driver(s, observe) {
    try {
      const trip =
        s.name === 'same-repository' ? { ...journey, destination: origin } : { ...journey }
      if (s.name === 'missing-global-destination') Reflect.deleteProperty(trip, 'destination')
      observe('result', matchesMovement(trip, s.row, s.source))
    } catch {
      observe('result', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'stale trip accepted',
      law: id,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'result', value: true }],
    },
  ],
})
