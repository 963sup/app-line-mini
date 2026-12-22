/*
# 企業團隊的單庫授權與解除連結

## Purpose

驗證企業團隊能取得組織追加的角色，且失效後不影響其他授權。

```ts
effectiveRepositoryPermission(repository, 'u', unlinkedFacts) // → independent direct role remains, detached enterprise source absent
repositoryTeamIncarnations(ownerId, uid, rebuiltTeamFacts) // → current generation only
```

## Scope

IAM 當前資格、儲存庫授權目錄、單庫角色與授權世代。

## Laws

### REPO-ET-01

同企業已連結團隊的有效成員可取得單庫追加角色，其他團隊或失效名冊不得貢獻資格。

### REPO-ET-02

解除連結立即停止該來源，保留獨立直接角色。重新連結或重建團隊不恢復舊授權。

## Authority

REPO-ET-01 依據 [GitHub Enterprise teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams)。
REPO-ET-02 依據 [RG-01、RG-04、RG-05](../../../src/contexts/domain-map.md) 與 [IAM 模型](../../../docs/domain/iam.model.md#model)。

## Invariants

團隊來源、組織連結、成員名冊及授權世代必須同時有效。

## State Transitions

連結、授權、解除、重新連結或重建後重讀原授權。

## Edge Cases

無本地團隊、基礎權限為 none、來源錯誤、直接成員仍在。

## Counterexamples

忽略企業團隊的 write，或解除連結後殘留 write。

## Known Limitations

驗證領域快照。持久化與 HTTP 契約另由整合測試驗證。

## Unresolved Design Decisions

企業強制角色與跨企業移轉政策不在本次範圍。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  nextLinkVersions,
  repositoryLink,
} from '../../../src/contexts/governance/domain/organization-structure-repository-links.policy.ts'
import { effectiveMembership } from '../../../src/contexts/governance/domain/organization-membership.aggregate.ts'
import { disclosedTeams } from '../../../src/contexts/governance/domain/organization-account-team-disclosure.policy.ts'
import { effectiveRepositoryPermission } from '../../../src/contexts/collaboration/contracts/repository-permission.schema.ts'
import { repositoryTeamIncarnations } from '../../../src/contexts/governance/domain/organization-structure-team-eligibility.policy.ts'
import {
  repositoryTeamChange,
  repositoryTeamDirectory,
} from '../../../src/contexts/collaboration/domain/repository-grants.policy.ts'

const ownerId = 'organization:o'
const enterpriseId = 'enterprise:e'
const id = enterpriseId + '/t'
const histories = fc.tuple(fc.integer({ min: 0, max: 63 }), fc.boolean())
type History = [number, boolean]
function exercise([mask, direct]: History) {
  const org = {
    id: ownerId,
    version: 4,
    enterpriseId,
    linkedTeams: [id],
    teamLinkVersions: { [id]: 1 },
    members: ['admin', 'u'],
    directOwners: ['admin'],
    repositoryBasePermission: 'none' as const,
    teams: [],
  }
  const team = {
    id,
    name: 'Ops',
    visible: true,
    ownerAccountId: enterpriseId,
    incarnation: 'one',
    members: ['u'],
  }
  const enterprise = {
    id: enterpriseId,
    kind: 'Enterprise' as const,
    members: ['u'],
    teams: [team],
  }
  const initial = effectiveMembership(org, enterprise)
  const teams = disclosedTeams('admin', initial)
  const target = repositoryTeamChange(ownerId, id, 4, { ...initial, teams }, (uid) =>
    repositoryTeamIncarnations(ownerId, uid, initial),
  )
  const repository = {
    ownerId,
    teamReads: target ? [{ id, incarnation: target.incarnation, role: 'write' as const }] : [],
    directRoles: direct ? [{ uid: 'u', role: 'read' as const }] : [],
  }
  const read = (a: typeof initial) =>
    effectiveRepositoryPermission(repository, 'u', a).role ?? 'none'
  const current = effectiveMembership(
    { ...org, linkedTeams: mask & 1 ? [] : [id] },
    {
      ...enterprise,
      id: mask & 2 ? 'enterprise:other' : enterpriseId,
      members: mask & 4 ? [] : ['u'],
      teams: [
        {
          ...team,
          ownerAccountId: mask & 8 ? 'enterprise:x' : enterpriseId,
          members: mask & 16 ? [] : ['u'],
          incarnation: mask & 32 ? 'two' : 'one',
        },
      ],
    },
  )
  const removed = {
    ...org,
    version: 5 + mask,
    linkedTeams: [],
    teamLinkVersions: nextLinkVersions(org, []),
  }
  const unlinked = effectiveMembership(removed, enterprise)
  const generations = nextLinkVersions(removed, [id])
  const relinked = effectiveMembership({ ...org, teamLinkVersions: generations }, enterprise)
  const unchanged = nextLinkVersions({ ...org, teamLinkVersions: generations, version: 6 + mask }, [
    id,
    'other',
  ])
  const repaired = nextLinkVersions({ ...org, teamLinkVersions: undefined }, [id])
  const malformed = [
    repositoryLink({ teamLinkVersions: org.teamLinkVersions }, team, new Set()),
    repositoryLink({ ...org, teamLinkVersions: undefined }, team, new Set()),
    repositoryLink({ ...org, teamLinkVersions: { [id]: -1 } }, team, new Set()),
    repositoryLink({ ...org, teamLinkVersions: { [id]: 1.5 } }, team, new Set()),
    repositoryLink(org, { ...team, incarnation: '' }, new Set()),
    repositoryLink({ ...org, id: enterpriseId }, team, new Set()),
    repositoryLink(
      { ...org, teamLinkVersions: { foreign: 1 } },
      { ...team, id: 'foreign' },
      new Set(),
    ),
  ].map(Boolean)
  const unnamedTeam = repositoryLink(
    org,
    { id, incarnation: 'current', ownerAccountId: enterpriseId, members: [] },
    new Set(),
  )
  const details = {
    malformed,
    unnamedTeam: [unnamedTeam?.name, unnamedTeam?.incarnation],
    target: teams.map((t) => [t.id, t.name, t.ownerAccountId, t.incarnation, t.visible ?? false]),
    assigned: repositoryTeamDirectory(ownerId, teams).currentGrants(repository.teamReads).length,
  }
  const lifecycle = {
    relinked: read(relinked),
    generations,
    unchanged,
    repaired,
    removed: removed.teamLinkVersions,
  }
  return {
    details,
    lifecycle,
    initial: read(initial),
    affected: target?.affected ?? [],
    role: read(current),
    unlinked: read(unlinked),
    listed: repositoryTeamDirectory(ownerId, disclosedTeams('admin', unlinked)).currentGrants(
      repository.teamReads,
    ).length,
  }
}

oracleProperty<History, unknown>({
  id: 'REPO-ET-01',
  law: {
    statement: '有效連結團隊可取得單庫追加角色，失效資格不得貢獻角色。',
    authority: 'docs/domain/iam.model.md#model',
    limits: '領域快照，不含交易。',
  },
  owns: [
    'src/contexts/governance/domain/organization-structure-repository-links.policy.ts#repositoryLink',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 120,
    fixed: [
      { name: '無直接授權', history: [0, false] },
      { name: '直接讀取', history: [1, true] },
      { name: '重建', history: [32, false] },
    ],
  },
  model([mask, direct]) {
    const fallback = direct ? 'read' : 'none'
    return {
      initial: 'write',
      affected: ['u'],
      role: mask === 0 ? 'write' : fallback,
      details: {
        malformed: [false, false, false, false, false, false, false],
        unnamedTeam: [id, JSON.stringify(['current', 1])],
        target: [[id, 'Ops', enterpriseId, JSON.stringify(['one', 1]), true]],
        assigned: 1,
      },
    }
  },
  driver(h, observe) {
    let r
    try {
      r = exercise(h)
    } catch (error) {
      observe('access', { threw: error instanceof Error ? error.name : 'unknown' })
      return
    }
    observe('access', {
      details: r.details,
      initial: r.initial,
      affected: r.affected,
      role: r.role,
    })
  },
  check: (_, trace, expected) =>
    differs('access', 'REPO-ET-01', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '遺漏角色',
      law: 'REPO-ET-01',
      history: { fixed: '無直接授權' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as { initial: string }
        value.initial = 'none'
        return [{ checkpoint: 'access', value }]
      },
    },
  ],
})

oracleProperty<History, unknown>({
  id: 'REPO-ET-02',
  law: {
    statement: '解除連結後只保留獨立授權，舊世代不復活。',
    authority: 'docs/domain/iam.model.md#model',
    limits: '領域快照，不含交易。',
  },
  owns: [
    'src/contexts/governance/domain/organization-structure-repository-links.policy.ts#nextLinkVersions',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 120,
    fixed: [
      { name: '無直接授權', history: [0, false] },
      { name: '直接讀取', history: [1, true] },
      { name: '重建', history: [32, false] },
    ],
  },
  model([mask, direct]) {
    const fallback = direct ? 'read' : 'none'
    return {
      initial: 'write',
      unlinked: fallback,
      listed: 0,
      lifecycle: {
        relinked: fallback,
        generations: { [id]: 6 + mask },
        unchanged: { [id]: 6 + mask, other: 7 + mask },
        repaired: { [id]: 5 },
        removed: {},
      },
    }
  },
  driver(h, observe) {
    let r
    try {
      r = exercise(h)
    } catch (error) {
      observe('access', { threw: error instanceof Error ? error.name : 'unknown' })
      return
    }
    observe('access', {
      lifecycle: r.lifecycle,
      initial: r.initial,
      unlinked: r.unlinked,
      listed: r.listed,
    })
  },
  check: (_, trace, expected) =>
    differs('access', 'REPO-ET-02', trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '撤銷未生效',
      law: 'REPO-ET-02',
      history: { fixed: '無直接授權' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as { unlinked: string }
        value.unlinked = 'write'
        return [{ checkpoint: 'access', value }]
      },
    },
  ],
})
