/*
# 庫授權的團隊世代與提交資格

## Purpose

庫授權的團隊世代與提交資格。避免移轉後舊世代仍然可以讀取。

```ts
acceptsRepositoryScope(expected, actual, role) // → false on scope or generation mismatch
repositoryTeamChange(ownerId, 't', version, team, membership) // → current team generation and affected roster
```

## Scope

管理清單、成員影響範圍、授權替換、重送、移除及庫操作的提交資格。

## Laws

### REPO-TEAM-01

團隊授權只屬於同帳戶的指定團隊世代，重建後舊授權失效且舊撤銷不影響新授權。管理清單與受影響名冊均依當前世代判定，提交時重驗指定角色、Owner 與所要求版本。

## Authority

REPO-TEAM-01 依據 [來源契約](../../../docs/domain/repository.invariants.md#domain-repository-rules)。

## Invariants

團隊授權只屬於同帳戶的指定團隊世代，重建後舊授權失效且舊撤銷不影響新授權。

## State Transitions

授權 → 團隊重建 → 新授權 → 舊撤銷重送 → 撤銷新授權。封存允許移除既有權限。

## Edge Cases

移轉後舊版拒絕、零版與無權限、角色分離。

## Counterexamples

校準刻意模擬移轉後舊世代仍然可以讀取，應由 REPO-TEAM-01 捕獲。

## Known Limitations

以已讀取的 IAM 快照與角色事實驗證，不驗證快照隔離或實際寫入。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  acceptsRepositoryScope,
  changeRepositoryTeamGrant,
  repositoryTeamChange,
  repositoryTeamDirectory,
} from '../../../src/contexts/collaboration/domain/repository-grants.policy.ts'

const ownerId = 'organization:o'
const sibling = { id: 's', incarnation: 's' }
const old = { id: 't', incarnation: 'old', role: 'write' }
const fresh = { id: 't', incarnation: 'new', role: 'triage' }
const roles = ['read', 'triage', 'write', 'maintain'] as const
const max = Number.MAX_SAFE_INTEGER
const law = 'REPO-TEAM-01'
const histories = fc.tuple(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 15 }))
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '團隊授權只屬於同帳戶的指定團隊世代，重建後舊授權失效且舊撤銷不影響新授權。管理清單與受影響名冊均依當前世代判定，提交時重驗指定角色、Owner 與所要求版本。',
    authority: 'docs/domain/repository.invariants.md#domain-repository-rules',
    limits: '以已讀取的 IAM 快照與角色事實驗證，不驗證快照隔離或實際寫入。',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-grants.policy.ts#acceptsRepositoryScope',
    'src/contexts/collaboration/domain/repository-grants.policy.ts#changeRepositoryTeamGrant',
    'src/contexts/collaboration/domain/repository-grants.policy.ts#repositoryTeamChange',
    'src/contexts/collaboration/domain/repository-grants.policy.ts#repositoryTeamDirectory',
    'src/contexts/collaboration/domain/repository-grants.policy.ts#currentGrants',
    'src/contexts/collaboration/domain/repository-grants.policy.ts#assignedTeams',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '移轉後舊版拒絕', history: [1, 15] },
      { name: '零版與無權限', history: [0, 0] },
      { name: '角色分離', history: [3, 5] },
    ],
  },
  model(h) {
    const [v, mask] = h
    const permissions = roles.map((_, i) => Boolean(mask & (1 << i)))
    const deny = roles.map(() => false)
    const teams = [
      { id: 't', name: 'T' },
      { id: 's', name: 'S' },
    ]
    const saved = { teamReads: [sibling, fresh], accessVersion: v + 1 }
    return {
      scope: [permissions, deny, deny, deny, permissions],
      teams,
      grants: [fresh, sibling],
      assigned: [
        { ...teams[0], role: 'triage' },
        { ...teams[1], role: 'read' },
      ],
      empty: [],
      affected: [
        { id: 't', incarnation: 'new', affected: ['u'] },
        { id: 's', incarnation: 's', affected: ['v'] },
        null,
        null,
        null,
        null,
        null,
        null,
      ],
      moves: [
        { teamReads: [{ id: 'other', incarnation: 'new' }], accessVersion: v + 1 },
        saved,
        'replay',
        'replay',
        { teamReads: [sibling], accessVersion: v + 1 },
        null,
        null,
        null,
        'replay',
        { teamReads: [fresh], accessVersion: 1 },
        { teamReads: [sibling, { ...fresh, role: 'write' }], accessVersion: v + 1 },
        'replay',
        null,
      ],
    }
  },
  driver(h, observe) {
    try {
      const [v, mask] = h
      const actual = {
        ownerId,
        ownerVersion: v,
        ownerGeneration: 2,
        canRead: !!(mask & 1),
        canTriage: !!(mask & 2),
        writeRole: !!(mask & 4),
        canMaintain: !!(mask & 8),
      }
      const scope = [
        actual,
        { ...actual, ownerId: 'organization:x' },
        { ...actual, ownerVersion: v + 1 },
        { ...actual, ownerGeneration: 1 },
        { ownerId, ownerVersion: null },
      ].map((expected) => roles.map((role) => acceptsRepositoryScope(expected, actual, role)))
      const roster = [
        { id: 'empty', name: 'E', ownerAccountId: ownerId, incarnation: '' },
        { id: 'foreign', name: 'X', incarnation: 'foreign', ownerAccountId: 'x' },
        { id: 't', name: 'T', ownerAccountId: ownerId, incarnation: 'new' },
        { id: 's', name: 'S', incarnation: 's', ownerAccountId: ownerId },
      ]
      const directory = repositoryTeamDirectory(ownerId, roster)
      const grants = [old, fresh, sibling, { id: 'foreign', incarnation: 'foreign' }]
      const facts = { version: v, members: ['u', 'v', 'w'], teams: roster }
      const membership = (uid: string) =>
        new Map([
          ['t', uid === 'u' ? 'new' : 'old'],
          ['s', uid === 'v' ? 's' : 'old'],
        ])
      const affected = ['t', 's', 'foreign', 'absent', 'empty'].map(
        (id) => repositoryTeamChange(ownerId, id, v, facts, membership) ?? null,
      )
      affected.push(
        repositoryTeamChange(ownerId, 't', v + 1, facts, membership) ?? null,
        repositoryTeamChange(ownerId, 't', v, undefined, membership) ?? null,
        repositoryTeamChange(ownerId, 't', v, { version: v, members: [] }, membership) ?? null,
      )
      const base = { accessVersion: v, archived: false, teamReads: [sibling, fresh] }
      const change = changeRepositoryTeamGrant<string>
      const moves = [
        change(
          { ...base, teamReads: [{ id: 'other', incarnation: 'new' }, fresh] },
          fresh,
          'revoke',
          v,
        ),
        change({ ...base, teamReads: [sibling, old] }, fresh, 'grant', v),
        change(base, old, 'revoke', v),
        change(base, fresh, 'grant', v),
        change({ ...base, archived: true }, fresh, 'revoke', v),
        change(base, fresh, 'revoke', v + 1),
        change({ ...base, archived: true }, old, 'grant', v),
        change({ ...base, accessVersion: max }, fresh, 'revoke', max),
        change(base, { ...sibling, role: 'read' }, 'grant'),
        change({ archived: false }, fresh, 'grant'),
        change(base, { ...fresh, role: 'write' }, 'grant', v),
        change({ archived: false }, fresh, 'revoke'),
        change({ ...base, archived: true }, fresh, 'grant', v),
      ].map((x) => x ?? null)
      observe('result', {
        scope,
        teams: directory.teams,
        grants: directory.currentGrants(grants),
        assigned: directory.assignedTeams([...grants, { ...fresh, role: 'write' }]),
        empty: repositoryTeamDirectory(ownerId).assignedTeams(),
        affected,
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
      name: '移轉後舊世代仍然可以讀取',
      law,
      history: { fixed: '移轉後舊版拒絕' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as { scope: Array<Array<boolean>> }
        value.scope[3][0] = true
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
