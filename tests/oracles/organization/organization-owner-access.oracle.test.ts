/*
# 名冊投影與資源管理權

## Purpose

名冊投影與資源管理權。避免繼承成員取得管理權。

```ts
effectiveMembership(source, parent) // → direct roster plus valid inherited membership
evaluateResourceOwnerAccess('u', id, facts) // → inherited membership cannot restore old direct-owner authority
```

## Scope

從有效成員投影到個人與組織資源的 Owner 查權。

## Laws

### IAM-AUTH-01

組織資格取直接名冊與有效企業團隊來源的聯集。只有直接在籍且受指派者能管理。每次讀取須反映當前帳戶與版本，繼承不得復活舊 Owner。

## Authority

IAM-AUTH-01 依據 [來源契約](../../../docs/domain/organization.model.md#model)。

## Invariants

組織資格取直接名冊與有效企業團隊來源的聯集。

## State Transitions

撤銷指派後降為普通成員，最後來源消失後不得取得資源資格。

## Edge Cases

撤權、繼承與最後來源消失、重新加入與再次授權，以及團隊路徑冒用組織識別。

## Counterexamples

校準刻意模擬繼承成員取得管理權，應由 IAM-AUTH-01 捕獲。

## Known Limitations

直接名冊寫入、團隊管理與庫內角色另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { evaluateResourceOwnerAccess as access } from '../../../src/contexts/governance/domain/organization-ownership-access-owner.policy.ts'
import { effectiveMembership } from '../../../src/contexts/governance/domain/organization-membership.aggregate.ts'

const org = 'organization:o'
const enterprise = 'enterprise:e'
const states = [
  'owner',
  'direct',
  'both',
  'team',
  'unlinked',
  'foreign',
  'expired',
  'absent',
  'mismatch',
  'missing',
  'personal',
  'other',
  'enterprise',
  'team-path',
] as const
const law = 'IAM-AUTH-01'
const histories = fc.array(fc.constantFrom(...states), { minLength: 1, maxLength: 16 })
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '組織資格取直接名冊與有效企業團隊來源的聯集。只有直接在籍且受指派者能管理。每次讀取須反映當前帳戶與版本，繼承不得復活舊 Owner。',
    authority: 'docs/domain/organization.model.md#model',
    limits: '直接名冊寫入、團隊管理與庫內角色另驗。',
  },
  owns: [
    'src/contexts/governance/domain/organization-ownership-access-owner.policy.ts#evaluateResourceOwnerAccess',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '撤權、繼承與最後來源消失', history: [...states] },
      { name: '重新加入與再次授權', history: ['owner', 'direct', 'absent', 'direct', 'owner'] },
    ],
  },
  model(h) {
    return h.map((s, i) => {
      if (s === 'personal') return { ownerId: 'u', ownerVersion: null, canManage: true }
      if (!['owner', 'direct', 'both', 'team'].includes(s)) return null
      return { ownerId: org, ownerVersion: i + 1, canManage: s === 'owner' }
    })
  },
  driver(h, observe) {
    try {
      observe(
        'result',
        h.map((s, i) => {
          const ids: Partial<Record<(typeof states)[number], string>> = {
            personal: 'u',
            other: 'v',
            enterprise,
            'team-path': 'organization:o/team',
          }
          const id = ids[s] ?? org
          const direct = ['owner', 'direct', 'both', 'mismatch', 'other', 'enterprise']
          const members = s === 'team-path' || direct.includes(s) ? ['v', 'u'] : ['v']
          const source = {
            id: s === 'mismatch' ? 'organization:x' : id,
            version: i + 1,
            members,
            directOwners: s === 'direct' || s === 'both' ? ['v'] : ['v', 'u'],
            enterpriseId: enterprise,
            linkedTeams: s === 'unlinked' ? [] : ['t'],
          }
          const parent = {
            id: enterprise,
            kind: 'Enterprise' as const,
            members: s === 'expired' ? [] : ['u'],
            teams: [
              {
                id: 't',
                incarnation: 'gen',
                ownerAccountId: s === 'foreign' ? 'enterprise:x' : enterprise,
                members: s === 'absent' ? [] : ['u'],
              },
            ],
          }
          const facts = s === 'missing' ? undefined : effectiveMembership(source, parent)
          return access('u', id, facts) ?? null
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
      name: '繼承成員取得管理權',
      law,
      history: { fixed: '撤權、繼承與最後來源消失' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<{ canManage: boolean }>
        value[3].canManage = true
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
