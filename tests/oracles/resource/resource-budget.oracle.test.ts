/*
# 預算餘額與世代回收

## Purpose

預算餘額與世代回收。避免忽略已消耗額度。

```ts
isValidCapacity({ capacity: 5, allocated: 4, consumed: 2 }) // → false
planBudgetChange(budget, reclaim, next, nextParent) // → rejects stale or excessive reclaim
```

## Scope

容量有效性、摘要與既有庫預算的歷史回收。

## Laws

### RES-BUD-01

容量及各項占用必須為非負安全整數，合計不得超額。回收不得超過剩餘額度，限同世代且父子版次相符，成功時兩側同額減少並各推進一版。

## Authority

RES-BUD-01 依據 [來源契約](../../../docs/domain/resource.model.md#domain-financial-model)。

## Invariants

容量及各項占用必須為非負安全整數，合計不得超額。

## State Transitions

回收前後保留消耗與下游承諾。過期父版重送應衝突。

## Edge Cases

剛好收回剩餘額度、完全耗盡、承諾超額、零容量。

## Counterexamples

校準刻意模擬忽略已消耗額度，應由 RES-BUD-01 捕獲。

## Known Limitations

未涵蓋費率、收據保存、授權或 Firestore 原子提交。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  availableBudget,
  capacitySummary,
  isValidCapacity,
} from '../../../src/contexts/operations/domain/resource-financial-capacity.vo.ts'
import { planBudgetChange } from '../../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts'

const quantity = fc.integer({ min: 0, max: 12 })
const invalid = [-1, 0.5, Number.MAX_SAFE_INTEGER + 1]
const malformed = invalid.flatMap((n) => [
  [n, 0, 0],
  [12, n, 0],
  [12, 0, n],
])
function allocation(capacity: number, allocated: number, consumed: number) {
  return {
    enterpriseId: 'enterprise:e',
    organizationId: 'organization:o',
    repositoryId: 'r',
    ownerGeneration: 3,
    affiliationVersion: 2,
    version: 5,
    capacity,
    allocated,
    consumed,
  }
}
const law = 'RES-BUD-01'
const histories = fc.tuple(quantity, quantity, quantity, fc.integer({ min: 1, max: 12 }))
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '容量及各項占用必須為非負安全整數，合計不得超額。回收不得超過剩餘額度，限同世代且父子版次相符，成功時兩側同額減少並各推進一版。',
    authority: 'docs/domain/resource.model.md#domain-financial-model',
    limits: '未涵蓋費率、收據保存、授權或 Firestore 原子提交。',
  },
  owns: [
    'src/contexts/operations/domain/resource-financial-capacity.vo.ts#isValidCapacity',
    'src/contexts/operations/domain/resource-financial-capacity.vo.ts#capacitySummary',
    'src/contexts/operations/domain/resource-financial-capacity.vo.ts#availableBudget',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '剛好收回剩餘額度', history: [10, 3, 5, 2] },
      { name: '完全耗盡', history: [10, 3, 7, 1] },
      { name: '承諾超額', history: [5, 4, 2, 1] },
      { name: '零容量', history: [0, 0, 0, 1] },
    ],
  },
  model(h) {
    const [cap, a, c, n] = h
    const free = cap - (a + c)
    const valid = free >= 0
    const budget = allocation(cap, a, c)
    return {
      valid,
      free,
      malformed: malformed.map(() => false),
      summary: valid ? { budget, available: free } : null,
      moves: [
        free >= n ? [cap - n, cap - n, 6, 8, a, c, 'conflict'] : 'conflict',
        'conflict',
        'conflict',
        'conflict',
        'conflict',
      ],
    }
  },
  driver(h, observe) {
    try {
      const [cap, a, c, n] = h
      const b = allocation(cap, a, c),
        valid = isValidCapacity(b)
      const moves = [0, 1, 2, 3, 4].map((k) => {
        const parent = {
          enterpriseId: b.enterpriseId,
          organizationId: b.organizationId,
          affiliationVersion: k === 1 ? 1 : 2,
          ownerGeneration: 0,
          capacity: 20,
          allocated: cap,
          consumed: 0,
          version: 7,
        }
        const cmd = {
          action: 'recover' as const,
          amount: n,
          version: k === 2 ? 4 : 5,
          parentVersion: k === 3 ? 6 : 7,
          ownerGeneration: k === 4 ? 2 : 3,
          affiliationVersion: 2,
        }
        const r = planBudgetChange(b, cmd, b, parent)
        if (r.status !== 'ok') return r.status
        return [
          r.next.capacity,
          r.nextParent?.allocated,
          r.next.version,
          r.nextParent?.version,
          r.next.allocated,
          r.next.consumed,
          planBudgetChange(b, cmd, r.next, r.nextParent).status,
        ]
      })
      observe('result', {
        valid,
        free: availableBudget(b),
        malformed: malformed.map(([capacity, allocated, consumed]) =>
          isValidCapacity({ capacity, allocated, consumed }),
        ),
        summary: valid ? capacitySummary(b) : null,
        moves,
      })
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '忽略已消耗額度',
      law,
      history: { fixed: '剛好收回剩餘額度' },
      corrupt(trace) {
        const value = { ...(trace[0].value as object), free: 7 }
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
