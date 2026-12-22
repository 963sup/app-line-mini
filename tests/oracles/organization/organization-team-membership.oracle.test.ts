/*
# 團隊撤權與版本競爭

## Purpose

團隊撤權與版本競爭。避免維護者可自行指派角色。

```ts
changeTeamMembership('u', { ...remove, userId: 'm', expectedVersion: 4 }, store) // → removing an authorized team member also removes their maintainer role
changeTeamMembership('u', staleCommand, store) // → no successful change
```

## Scope

以組織團隊名冊檢查指令回應、條件寫入及撤銷後再次操作。

## Laws

### IAM-MEM-01

直接 Owner 可調整既有成員角色，團隊維護者只能管理本團隊成員。撤銷成員同步移除其維護權。版本過期或競爭失敗不得回報成功。

## Authority

IAM-MEM-01 依據 [來源契約](../../../docs/domain/organization.model.md#model)。

## Invariants

直接 Owner 可調整既有成員角色，團隊維護者只能管理本團隊成員。

## State Transitions

撤銷後以被撤銷者的身分重試必須拒絕。並行競爭落敗時不提交名冊。

## Edge Cases

維護者指派角色、撤權後重試及以團隊路徑代替帳戶。

## Counterexamples

校準刻意模擬維護者可自行指派角色，應由 IAM-MEM-01 捕獲。

## Known Limitations

合成 Store 模擬版本競爭，不代表 Firestore 實際同時提交。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { changeTeamMembership } from '../../../src/contexts/governance/application/organization-change-team-membership.command.ts'
import type { TeamMembershipStore } from '../../../src/contexts/governance/ports/outbound/organization-change-team-membership.out-port.ts'

const scenarios = [
  'owner',
  'delegate',
  'demote',
  'delegateRole',
  'outsider',
  'stale',
  'race',
  'unknown',
  'missing',
  'foreign',
  'overflow',
  'teamPath',
  'noTeam',
] as const
const id = 'organization:o'
const original = {
  id: 't',
  name: 'Team',
  incarnation: 'g1',
  ownerAccountId: id,
  members: ['m', 'u'],
  maintainers: ['m', 'u'],
}
const law = 'IAM-MEM-01'
const histories = fc.array(fc.constantFrom(...scenarios), { minLength: 1, maxLength: 16 })
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '直接 Owner 可調整既有成員角色，團隊維護者只能管理本團隊成員。撤銷成員同步移除其維護權。版本過期或競爭失敗不得回報成功。',
    authority: 'docs/domain/organization.model.md#model',
    limits: '合成 Store 模擬版本競爭，不代表 Firestore 實際同時提交。',
  },
  owns: [
    'src/contexts/governance/domain/organization-membership-access-directory.policy.ts#rosterAuthority',
    'src/contexts/governance/application/organization-change-team-membership.command.ts#changeTeamMembership',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [{ name: '維護者指派角色及撤權後重試', history: [...scenarios] }],
  },
  model(h) {
    return h.map((s) => {
      const status = {
        owner: 'ok',
        delegate: 'ok',
        demote: 'ok',
        delegateRole: 'forbidden',
        outsider: 'forbidden',
        stale: 'conflict',
        race: 'conflict',
        unknown: 'invalid',
        missing: 'forbidden',
        foreign: 'forbidden',
        overflow: 'conflict',
        teamPath: 'forbidden',
        noTeam: 'invalid',
      }[s]
      const team = { ...original, members: s === 'demote' ? ['m', 'u'] : ['m'], maintainers: ['m'] }
      const attempt = status === 'ok' || s === 'race'
      return [
        { status, ...(status === 'ok' && { version: 4 }) },
        attempt ? [[id, 3, { teams: [team] }]] : [],
        status === 'ok' ? { status: 'forbidden' } : null,
      ]
    })
  },
  async driver(h, observe) {
    try {
      const results = []
      for (const s of h) {
        const version = s === 'overflow' ? Number.MAX_SAFE_INTEGER : 3
        const accountId = s === 'teamPath' ? id + '/t' : id
        const state = {
          id: s === 'foreign' ? 'organization:x' : accountId,
          version,
          members: ['o', 'm', 'u', 'z'],
          directOwners: ['o'],
          teams:
            s === 'noTeam'
              ? undefined
              : [{ ...structuredClone(original), ownerAccountId: accountId }],
        }
        const writes: Array<unknown> = []
        const store: TeamMembershipStore = {
          read: (key) => Promise.resolve(key === accountId && s !== 'missing' ? state : undefined),
          save: (key, v, patch) => {
            writes.push([key, v, structuredClone(patch)])
            if (s === 'race') return Promise.resolve(false)
            state.teams = patch.teams.map((t) => ({
              ...t,
              members: [...t.members],
              maintainers: [...(t.maintainers ?? [])],
            }))
            state.version++
            return Promise.resolve(true)
          },
        }
        const actor = s === 'delegate' || s === 'delegateRole' ? 'm' : s === 'outsider' ? 'z' : 'o'
        const remove = {
          action: 'revoke' as const,
          accountId,
          teamId: 't',
          userId: s === 'unknown' ? 'x' : 'u',
          expectedVersion: s === 'stale' ? 2 : version,
        }
        const result = await changeTeamMembership(
          actor,
          s === 'demote' || s === 'delegateRole'
            ? { ...remove, action: 'grant', role: 'member' }
            : remove,
          store,
        )
        const retry =
          result.status === 'ok'
            ? await changeTeamMembership('u', { ...remove, userId: 'm', expectedVersion: 4 }, store)
            : null
        results.push([result, writes, retry])
      }
      observe('result', results)
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '維護者可自行指派角色',
      law,
      history: { fixed: '維護者指派角色及撤權後重試' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<Array<unknown>>
        value[3][0] = { status: 'ok', version: 4 }
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
