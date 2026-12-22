/*
# 組織工時隔離

## Purpose

驗證管理資格與跨庫工時的來源歸屬。

```ts
permitsWorkManagement({ organization: true, owner: true, member: true, self: true, review: true }) // → false for self-review
includesWorkObservation('org', 'member', repository, observation) // → false when generations differ
```

## Scope

同一交易解析的帳戶、成員、來源世代及審核對象。

## Laws

### HUMAN-ORG-01

只有組織 Owner 能管理現任成員，且不得自審。每筆觀測須符合組織、本人及該庫世代。

## Authority

Workforce 組織工時管理及本人查詢邊界。

## Invariants

個人、外組織與舊世代不貢獻組織工時。

## State Transitions

移轉或失去資格後重新驗證。

## Edge Cases

同一組織兩庫可有不同世代。

## Counterexamples

使用觸發簽退的世代比較全部儲存庫會遺漏有效工時。

## Known Limitations

實際資料組合另由交易及瀏覽器測試覆蓋。

## Unresolved Design Decisions

未授權代理審核人。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  includesWorkObservation,
  permitsWorkManagement,
} from '../../../src/contexts/operations/domain/workforce-working-time-organization.policy.ts'

const id = 'HUMAN-ORG-01'
const histories = Array.from({ length: 256 }, (_, i) => i)
oracleProperty<number, unknown>({
  id,
  law: {
    statement:
      'Organization management and source inclusion respect independent scope and generation.',
    authority: 'Workforce',
    limits: 'Resolved account facts.',
  },
  owns: [
    'src/contexts/operations/domain/workforce-working-time-organization.policy.ts#permitsWorkManagement',
    'src/contexts/operations/domain/workforce-working-time-organization.policy.ts#includesWorkObservation',
  ],
  histories,
  label: (n) => 'combination ' + n,
  model: (n) => ({ manage: [7, 15, 23].includes(n % 32), include: n < 32 }),
  driver(n, observe) {
    const enabled = (bit: number) => Boolean(n & bit)
    observe('result', {
      manage: permitsWorkManagement({
        organization: enabled(1),
        owner: enabled(2),
        member: enabled(4),
        self: enabled(8),
        review: enabled(16),
      }),
      include: includesWorkObservation(
        'org',
        'member',
        { ownerId: enabled(32) ? 'other' : 'org', ownerGeneration: 3 },
        { subject: enabled(64) ? 'other' : 'member', ownerGeneration: enabled(128) ? 2 : 3 },
      ),
    })
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [{ name: 'lost decision', law: id, history: { enumerated: 7 }, corrupt: () => [] }],
})
