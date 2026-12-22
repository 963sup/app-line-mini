/*
# 群組派送的來源庫資格

## Purpose

群組派送的來源庫資格。個人庫、私有庫及封存庫均不得通過派送檢查。

```ts
isRepositoryEligibleForGroupDelivery(publicOrganizationRepository) // → true when unarchived
isRepositoryEligibleForGroupDelivery(archivedRepository) // → false
isRepositoryEligibleForGroupDelivery(publicPersonalRepository) // → false
```

## Scope

Issue 關閉通知入列及送出前共用的庫條件。

## Laws

### REPO-GROUP-01

只有公開且未封存的組織庫符合群組派送的庫條件。變更歸屬、可見性或封存後，下一次判定立即反映變更。

## Authority

REPO-GROUP-01 依據[群組派送來源不變量](../../../docs/domain/repository.invariants.md#ports-7)。

## Invariants

只有公開且未封存的組織庫符合群組派送的庫條件。

## State Transitions

組織庫公開 → 私有 → 公開但封存 → 解封，只有首尾符合。個人庫即使公開且未封存仍不符合。

## Edge Cases

公開轉私有、封存及歸屬變更。

## Counterexamples

校準刻意模擬私有庫或個人公開庫通過派送檢查，應由 REPO-GROUP-01 捕獲。

## Known Limitations

綁定、在席、能力與 LINE 實際送達另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { isRepositoryEligibleForGroupDelivery as eligible } from '../../../src/contexts/collaboration/domain/repository-delivery-group-delivery.policy.ts'

const law = 'REPO-GROUP-01'
// Independent snapshot axes: public (1), archived (2), organization-owned (4).
const histories = fc.array(fc.integer({ min: 0, max: 7 }), { minLength: 1, maxLength: 16 })
oracleProperty<Array<number>, unknown>({
  id: law,
  law: {
    statement:
      '只有公開且未封存的組織庫符合群組派送的庫條件。變更歸屬、可見性或封存後，下一次判定立即反映變更。',
    authority: 'docs/domain/repository.invariants.md#ports-7',
    limits: '綁定、在席、能力與 LINE 實際送達另驗。',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-delivery-group-delivery.policy.ts#isRepositoryEligibleForGroupDelivery',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    states: ['eligible', 'private', 'archived', 'personal-public'],
    constructed: [
      {
        name: 'all source facts',
        enters: ['eligible', 'private', 'archived', 'personal-public'],
        build: () => [0, 1, 2, 3, 4, 5, 6, 7],
      },
    ],
    fixed: [{ name: '公開轉私有與封存', history: [5, 4, 7, 6, 5, 1, 5] }],
  },
  reached(h) {
    return [
      ...(h.includes(5) ? ['eligible'] : []),
      ...(h.includes(4) ? ['private'] : []),
      ...(h.includes(7) ? ['archived'] : []),
      ...(h.includes(1) ? ['personal-public'] : []),
    ]
  },
  // Truth-table result from the charter: organization and public, without archive.
  model(h) {
    return h.map((state) => state === 5)
  },
  driver(h, observe) {
    try {
      observe(
        'result',
        h.map((state) => {
          const facts = {
            ownerId: state & 4 ? 'organization:10000000-0000-4000-8000-000000000001' : 'user',
            incarnation: 'i',
            public: !!(state & 1),
            archived: !!(state & 2),
            organizationOwned: !!(state & 4),
          }
          return eligible(facts)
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
      name: '私有庫通過派送檢查',
      law,
      history: { fixed: '公開轉私有與封存' },
      corrupt(trace) {
        const value = [...(trace[0].value as Array<boolean>)]
        value[1] = true
        return [{ checkpoint: 'result', value }]
      },
    },
    {
      name: '個人公開庫通過派送檢查',
      law,
      history: { fixed: '公開轉私有與封存' },
      corrupt(trace) {
        const value = [...(trace[0].value as Array<boolean>)]
        value[5] = true
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
