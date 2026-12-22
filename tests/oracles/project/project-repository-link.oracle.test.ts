/*
# 專案連結依目前歸屬判定

## Purpose

專案連結依目前歸屬判定。避免封存後仍允許連結。

```ts
canLinkRepository('a', archivedRepository) // → false
sharesProjectOwner('a', transferredRepository) // → false when the owner is now different
```

## Scope

逐次比較歸屬與變更資格。

## Laws

### PRJ-LINK-01

只有存在、同 Owner 且未封存的庫能變更連結。封存不改變歸屬，移轉後須重新判定。

## Authority

PRJ-LINK-01 依據 [來源契約](../../../docs/domain/project.invariants.md#domain-repository-link-rules)。

## Invariants

只有存在、同 Owner 且未封存的庫能變更連結。

## State Transitions

同屬 → 封存 → 移轉 → 來源消失，每步重新讀取。

## Edge Cases

封存後移轉與刪除。

## Counterexamples

校準刻意模擬封存後仍允許連結，應由 PRJ-LINK-01 捕獲。

## Known Limitations

未涵蓋專案編輯者授權與持久化。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  canLinkRepository,
  sharesProjectOwner,
} from '../../../src/contexts/collaboration/domain/project-repository-link.vo.ts'

const sources = [
  undefined,
  { ownerId: 'a', archived: false },
  { ownerId: 'a', archived: true },
  { ownerId: 'b', archived: false },
  { ownerId: 'b', archived: true },
  { ownerId: 'a' },
]
const law = 'PRJ-LINK-01'
const histories = fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 1, maxLength: 16 })
oracleProperty<Array<number>, unknown>({
  id: law,
  law: {
    statement: '只有存在、同 Owner 且未封存的庫能變更連結。封存不改變歸屬，移轉後須重新判定。',
    authority: 'docs/domain/project.invariants.md#domain-repository-link-rules',
    limits: '未涵蓋專案編輯者授權與持久化。',
  },
  owns: [
    'src/contexts/collaboration/domain/project-repository-link.vo.ts#sharesProjectOwner',
    'src/contexts/collaboration/domain/project-repository-link.vo.ts#canLinkRepository',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [{ name: '封存後移轉與刪除', history: [1, 2, 3, 0, 4, 5] }],
  },
  model(h) {
    return h.map((i) => [i === 0 ? null : [1, 2, 5].includes(i), [1, 5].includes(i)])
  },
  driver(h, observe) {
    try {
      observe(
        'result',
        h.map((i) => {
          const r = sources[i]
          return [r ? sharesProjectOwner('a', r) : null, canLinkRepository('a', r)]
        }),
      )
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '封存後仍允許連結',
      law,
      history: { fixed: '封存後移轉與刪除' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<Array<boolean>>
        value[1][1] = true
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
