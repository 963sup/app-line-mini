/*
# 治理帳戶初始狀態

## Purpose

確保企業與組織的建立者是首位直接 Owner。

```ts
initialGovernance('u') // → version 1, sole member and direct owner u, no name
```

## Scope

治理帳戶建立時交付持久化的名冊與版本。

## Laws

### IAM-ROOT-01

新帳戶版本為一，名冊與直接 Owner 各只有建立者。未提供名稱時不寫入名稱。

## Authority

[治理狀態](../../../docs/domain/organization.model.md#domain-account-cases)

## Invariants

兩份名冊獨立，建立另一帳戶不影響先前狀態。

## State Transitions

依序建立有名稱及無名稱的帳戶。

## Edge Cases

相同建立者、空名稱、略過名稱及不同建立者。

## Counterexamples

校準移除第一位直接 Owner。

## Known Limitations

不涵蓋提交前的建立資格與 Firestore 交易。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { initialGovernance } from '../../../src/contexts/governance/domain/organization-account-governance-state.aggregate.ts'

const law = 'IAM-ROOT-01'
const choices = ['personal', 'named', 'empty', 'other'] as const
const histories = fc.array(fc.constantFrom(...choices), { minLength: 1, maxLength: 8 })
oracleProperty<Array<(typeof choices)[number]>, unknown>({
  id: law,
  law: {
    statement: '建立時版本為一，建立者是唯一直接成員與 Owner。',
    authority: 'docs/domain/organization.model.md#domain-account-cases',
    limits: '限初始快照。',
  },
  owns: [
    'src/contexts/governance/domain/organization-account-governance-state.aggregate.ts#initialGovernance',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 32,
    fixed: [{ name: '逐一建立', history: [...choices] }],
  },
  model(h) {
    return h.map((s) => {
      const id = s === 'other' ? 'v' : 'u'
      return {
        version: 1,
        members: [id],
        directOwners: [id],
        separate: true,
        ...(s === 'named' ? { name: '研發' } : s === 'empty' ? { name: '' } : {}),
      }
    })
  },
  driver(h, observe) {
    const records = h.map((s) => {
      switch (s) {
        case 'other':
          return initialGovernance('v')
        case 'named':
          return initialGovernance('u', '研發')
        case 'empty':
          return initialGovernance('u', '')
        case 'personal':
          return initialGovernance('u')
      }
    })
    if (records.some((record: unknown) => record === undefined)) {
      observe('roots', { missingInitialState: true })
      return
    }
    observe(
      'roots',
      records.map((r) => ({
        ...r,
        separate:
          r.members !== r.directOwners &&
          records.filter((x) => x.members === r.members || x.directOwners === r.directOwners)
            .length === 1,
      })),
    )
  },
  check: (_, trace, expected) =>
    differs('roots', law, trace, [{ checkpoint: 'roots', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '沒有首位 Owner',
      law,
      history: { fixed: '逐一建立' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<{ directOwners: Array<string> }>
        value[0].directOwners = []
        return [{ checkpoint: 'roots', value }]
      },
    },
  ],
})
