/*
# 專案連結依目前歸屬判定

## Purpose

專案連結依目前歸屬判定。避免封存後仍允許連結。

```ts
canLinkRepository('a', archivedRepository) // → false
sharesProjectOwner('a', transferredRepository) // → false when the owner is now different
canLinkRepository('a', { ownerId: 'a', features: { projects: false } }) // → false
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

封存後移轉與刪除。既有 Repository settings 契約停用 Projects 時禁止新增工作，
且不改變原歸屬；測試明確啟用、停用及未指定的狀態。

## Counterexamples

校準刻意模擬封存或停用 Projects 後仍允許連結，應由 PRJ-LINK-01 捕獲。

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
  { ownerId: 'a', archived: false, features: { projects: false } },
  { ownerId: 'a', archived: false, features: { projects: true } },
  { ownerId: 'a', archived: false, features: {} },
]
const law = 'PRJ-LINK-01'
const histories = fc.array(fc.integer({ min: 0, max: 8 }), { minLength: 1, maxLength: 16 })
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
    states: [
      'missing',
      'same-owner',
      'archived',
      'transferred',
      'projects-disabled',
      'projects-enabled',
      'projects-unspecified',
    ],
    constructed: [
      {
        name: 'source changes and settings',
        enters: [
          'missing',
          'same-owner',
          'archived',
          'transferred',
          'projects-disabled',
          'projects-enabled',
          'projects-unspecified',
        ],
        build: () => [1, 2, 3, 0, 4, 5, 6, 7, 8],
      },
    ],
  },
  reached(h) {
    return [
      ...(h.includes(0) ? ['missing'] : []),
      ...(h.includes(1) ? ['same-owner'] : []),
      ...(h.includes(2) ? ['archived'] : []),
      ...(h.includes(3) ? ['transferred'] : []),
      ...(h.includes(6) ? ['projects-disabled'] : []),
      ...(h.includes(7) ? ['projects-enabled'] : []),
      ...(h.includes(8) ? ['projects-unspecified'] : []),
    ]
  },
  // Independent case table: the existing Repository settings property
  // (properties-repository-rest.test.ts) forbids creation of new links while
  // Projects is disabled; that restriction does not transfer ownership.
  model(h) {
    return h.map((i) => [i === 0 ? null : [1, 2, 5, 6, 7, 8].includes(i), [1, 5, 7, 8].includes(i)])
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
    {
      name: '停用 Projects 後仍允許新增連結',
      law,
      history: { constructed: 'source changes and settings' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<Array<boolean>>
        value[6][1] = true
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
