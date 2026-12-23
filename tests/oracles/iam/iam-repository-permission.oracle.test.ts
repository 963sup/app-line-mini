/*
# IAM 有效角色與 Repository 操作政策

## Purpose

防止將失效、外域或僅能看摘要的證據當成完整庫權限，並保留仍有效的獨立授權。

```ts
repositoryTeamIncarnations(owner, user, account, filter) // → no grants from a foreign roster
effectiveRepositoryPermission(repo, user, revokedFacts) // → only surviving independent grants
canReadPublicRepositorySummary(privateRepo) // → false
```

## Scope

從當前 Account 快照解析團隊世代，再驗證使用者的授權來源、最高角色、各項操作與讀取入口。

## Laws

### IAM-REPO-TEAM-01

只有來源名冊內的成員能使用同一作用域的團隊與連結。指定團隊須從直接成員資格出發。僅完整、無循環的組織階層能帶入祖先授權。

### IAM-REPO-ACCESS-01

每次依當前有效來源取最高角色。封存停用分流、寫入與維護。具名或公開摘要不提供完整讀權，企業內部讀權須核對本人、企業與歸屬版本。

## Authority

IAM Relationship 提供有效角色，Repository 依來源狀態決定摘要及操作。角色矩陣分開描述管理存取、內容讀取及封存限制。

## Invariants

外域名冊、舊團隊世代與錯誤企業資格不得提升權限。管理角色不等同於擁有者。僅有團隊祖先授權不構成直接成員資格。

## State Transitions

同一使用者依序經歷成員移除、重新加入、團隊重建、撤銷直接角色、封存與解除封存。重播以當期快照重新判定。

## Edge Cases

缺少名冊、跨組織同名團隊、無世代的舊團隊、斷鏈、循環、外部協作者、不同企業與公開摘要。

## Counterexamples

校準遺失團隊世代的觀測與無授權卻回傳完整讀權的觀測。失效來源不得蓋過仍有效的直接角色。

## Known Limitations

使用合成的領域快照，未驗證資料庫原子性、身分驗證及來源快照的讀取流程。

## Unresolved Design Decisions

本次權限契約範圍內無未決事項。
*/
import * as directory from '../../../src/contexts/collaboration/contracts/repository-permission.schema.ts'
import { canReadPublicRepositorySummary } from '../../../src/contexts/collaboration/domain/repository-access.policy.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  canReadRepository,
  effectiveRepositoryPermission,
} from '../../../src/contexts/collaboration/contracts/repository-permission.schema.ts'
import { repositoryTeamIncarnations } from '../../../src/contexts/governance/domain/organization-structure-team-eligibility.policy.ts'
import type { RepositoryAccessFacts } from '../../../src/contexts/governance/domain/organization-structure-team-eligibility.policy.ts'
import type { RepositoryRole } from '../../../src/contexts/governance/domain/iam-authorization-role.vo.ts'

const org = 'organization:alpha'
const other = 'organization:beta'
const user = 'alice'
const enterprise = 'enterprise:one'
const member: RepositoryAccessFacts = {
  id: org,
  members: [user],
  directOwners: [],
  repositoryBasePermission: 'none',
}
const leaf = {
  id: 'leaf',
  incarnation: 'new',
  members: [user],
  ownerAccountId: org,
  parentTeamId: 'parent',
}
const parent = {
  incarnation: 'parent',
  id: 'parent',
  members: [],
  ownerAccountId: org,
  parentTeamId: 'root',
}
const root = { id: 'root', members: [], ownerAccountId: org, incarnation: 'v3' }
const linked = { id: 'linked', grantScope: org, members: [user], incarnation: 'v2' }
const roster = { ...member, teams: [leaf, parent, root], repositoryLinks: [linked] }
const tree = { leaf: 'new', parent: 'parent', root: 'v3' }
type TeamCase = {
  name: string
  account?: RepositoryAccessFacts
  owner?: string
  filter?: string
  expected: Record<string, string>
}
const teams: Array<TeamCase> = [
  { name: 'absent', expected: {} },
  { name: 'foreign', account: { ...roster, id: other }, expected: {} },
  { name: 'removed', account: { ...roster, members: [] }, expected: {} },
  { name: 'all', account: roster, expected: { ...tree, linked: 'v2' } },
  { name: 'leaf and ancestors', account: roster, filter: 'leaf', expected: tree },
  { name: 'parent is not direct', account: roster, filter: 'parent', expected: {} },
  {
    name: 'missing team generation',
    account: {
      ...roster,
      teams: [{ ...leaf, incarnation: '' }, parent, root],
      repositoryLinks: [{ ...linked, incarnation: '' }],
    },
    expected: {},
  },
  { name: 'link only', account: roster, filter: 'linked', expected: { linked: 'v2' } },
  {
    name: 'link without local teams',
    account: {
      ...member,
      repositoryLinks: [
        linked,
        { ...linked, id: 'wrong', grantScope: other },
        { ...linked, id: 'absent', members: ['bob'] },
      ],
    },
    expected: { linked: 'v2' },
  },
  { name: 'link revoked', account: member, expected: {} },
  {
    name: 'independent direct teams',
    account: {
      ...member,
      teams: [
        leaf,
        parent,
        root,
        { ...root, id: 'second', members: [user] },
        { ...leaf, id: 'foreign', ownerAccountId: other },
      ],
    },
    filter: 'leaf',
    expected: tree,
  },
  {
    name: 'broken chain',
    account: { ...member, teams: [leaf, parent] },
    expected: { leaf: 'new' },
  },
  {
    name: 'foreign parent',
    account: { ...member, teams: [leaf, { ...parent, ownerAccountId: other }, root] },
    expected: { leaf: 'new' },
  },
  {
    name: 'cycle',
    account: { ...member, teams: [leaf, parent, { ...root, parentTeamId: 'parent' }] },
    expected: { leaf: 'new' },
  },
  {
    name: 'direct generation',
    account: {
      ...member,
      teams: [{ id: 'old', incarnation: 'g4', members: [user], ownerAccountId: org }],
    },
    expected: { old: 'g4' },
  },
  {
    name: 'enterprise has no inheritance',
    owner: enterprise,
    account: {
      ...member,
      id: enterprise,
      teams: [leaf, parent, root].map((t) => ({ ...t, ownerAccountId: enterprise })),
    },
    expected: { leaf: 'new' },
  },
]

// Bound traversal on cyclic fixtures even if a regression removes cycle detection.
function snapshot(facts?: RepositoryAccessFacts) {
  if (!facts?.teams) return facts
  const limit = facts.teams.length + 1
  return {
    ...facts,
    teams: facts.teams.map((team) => {
      let reads = 0
      return {
        ...team,
        get parentTeamId() {
          if (++reads > limit) throw new Error('non-terminating ancestry')
          return team.parentTeamId
        },
      }
    }),
  }
}

oracleProperty<TeamCase, unknown>({
  id: 'IAM-REPO-TEAM-01',
  law: {
    statement:
      'Only scoped, current memberships and intact organization chains contribute team generations.',
    authority: 'IAM Relationship team hierarchy and account scope',
    limits: 'Synthetic account snapshots.',
  },
  owns: [
    'src/contexts/collaboration/contracts/repository-permission.schema.ts#outsideRepositoryEntry',
    'src/contexts/governance/domain/organization-structure-team-eligibility.policy.ts#repositoryTeamIncarnations',
  ],
  histories: teams,
  label: (s) => s.name,
  model: (s) => s.expected,
  driver(s, observe) {
    try {
      const grants = repositoryTeamIncarnations(s.owner ?? org, user, snapshot(s.account), s.filter)
      observe('teams', Object.fromEntries(grants))
    } catch {
      observe('teams', 'failed to resolve')
    }
  },
  check: (_, trace, expected) =>
    differs(
      'teams',
      'IAM-REPO-TEAM-01',
      trace.map((row) => row.value),
      [expected],
    ) ?? pass,
  calibrations: [
    {
      name: 'lost memberships',
      law: 'IAM-REPO-TEAM-01',
      history: { enumerated: 3 },
      corrupt: () => [{ checkpoint: 'teams', value: {} }],
    },
  ],
})

type Repository = Parameters<typeof effectiveRepositoryPermission>[0]
type Source = ReturnType<typeof effectiveRepositoryPermission>['sources'][number]
type Decision = {
  name: string
  repo?: Partial<Repository>
  facts?: RepositoryAccessFacts
  qualification?: { subject: string; enterprise: string }
  role?: RepositoryRole
  sources?: Array<Source>
  owner?: boolean
  member?: boolean
  outside?: boolean
  summary?: boolean
  public?: boolean
  legacyRead?: boolean
}

const direct = (role: RepositoryRole): Source => ({ source: 'direct', role })
const grant = (role: RepositoryRole) => ({ uid: user, role })
const admin: Source = { role: 'admin', source: 'owner' }
const base: Source = { role: 'read', source: 'base' }
const inherited: Source = { role: 'maintain', source: 'team', teamId: 'root' }
const ownerFacts = { ...member, directOwners: [user] }
const assigned = {
  directRoles: [grant('triage')],
  teamReads: [{ id: 'root', incarnation: 'v3', role: 'maintain' as const }],
}
const qualified = { subject: user, enterprise }
const internal = {
  visibility: {
    visible: true,
    kind: 'internal' as const,
    enterpriseId: enterprise,
    affiliationVersion: 7,
  },
}
const affiliated = {
  ...member,
  members: [],
  enterpriseId: enterprise,
  enterpriseAffiliationVersion: 7,
}
const internalRead: Source = { source: 'internal', role: 'read' }

// The role matrix is independent of grant resolution and the production role ordering.
const capabilities = {
  none: [false, false, false, false, false],
  read: [true, false, false, false, false],
  triage: [true, true, false, false, false],
  write: [true, true, true, false, false],
  maintain: [true, true, true, true, false],
  admin: [true, true, true, true, true],
}
const roles: Array<RepositoryRole> = ['read', 'triage', 'write', 'maintain', 'admin']
const cases: Array<Decision> = [
  { name: 'no access' },
  { name: 'public summary', repo: { visibility: { visible: true } }, public: true },
  { name: 'named summary', repo: { directReaders: [user] }, summary: true },
  { name: 'another reader', repo: { directReaders: ['bob'], visibility: { visible: false } } },
  { name: 'personal owner', repo: { ownerId: user }, owner: true, role: 'admin', sources: [admin] },
  {
    name: 'personal collaborator',
    repo: { ownerId: 'bob', directRoles: [grant('write')] },
    role: 'write',
    sources: [direct('write')],
  },
  {
    name: 'personal roster cannot grant',
    repo: { ownerId: 'bob' },
    facts: { ...ownerFacts, id: 'bob' },
  },
  {
    name: 'organization owner',
    facts: ownerFacts,
    member: true,
    owner: true,
    role: 'admin',
    sources: [admin],
  },
  { name: 'stale owner', facts: { ...ownerFacts, members: [] } },
  {
    name: 'foreign owner',
    facts: { ...ownerFacts, id: other },
    repo: { directReaders: [user] },
    summary: true,
  },
  {
    name: 'foreign roster independent grant',
    facts: { ...ownerFacts, id: other },
    repo: assigned,
    role: 'triage',
    outside: true,
    sources: [direct('triage')],
  },
  {
    name: 'default base',
    facts: { id: org, members: [user], directOwners: [] },
    member: true,
    role: 'read',
    sources: [base],
  },
  {
    name: 'nonmember cannot inherit base',
    facts: { ...member, members: ['bob'], repositoryBasePermission: 'write' },
  },
  {
    name: 'member removed with independent read',
    repo: { directRoles: [grant('read')] },
    facts: { ...member, members: [], repositoryBasePermission: 'maintain' },
    role: 'read',
    outside: true,
    sources: [direct('read')],
  },
  {
    name: 'base outranks direct',
    repo: { directRoles: [grant('read')] },
    facts: { ...member, repositoryBasePermission: 'write' },
    member: true,
    role: 'write',
    sources: [direct('read'), { source: 'base', role: 'write' }],
  },
  {
    name: 'affiliation changed with independent write',
    repo: { ...internal, directRoles: [grant('write')] },
    facts: { ...affiliated, enterpriseAffiliationVersion: 8 },
    qualification: qualified,
    role: 'write',
    outside: true,
    sources: [direct('write')],
  },
  {
    name: 'internal alongside direct',
    repo: { ...internal, directRoles: [grant('write')] },
    facts: affiliated,
    qualification: qualified,
    role: 'write',
    outside: true,
    sources: [direct('write'), internalRead],
  },
  { name: 'no base', facts: member, member: true },
  { name: 'other grantee', repo: { directRoles: [{ uid: 'bob', role: 'admin' }] } },
  {
    name: 'highest of all',
    facts: { ...roster, directOwners: [user], repositoryBasePermission: 'write' },
    repo: assigned,
    owner: true,
    member: true,
    role: 'admin',
    sources: [admin, direct('triage'), { source: 'base', role: 'write' }, inherited],
  },
  {
    name: 'team default',
    facts: roster,
    repo: { teamReads: [{ id: 'linked', incarnation: 'v2' }] },
    member: true,
    role: 'read',
    sources: [{ source: 'team', teamId: 'linked', role: 'read' }],
  },
  {
    name: 'empty generation',
    facts: { ...member, teams: [{ ...leaf, incarnation: '' }] },
    repo: { teamReads: [{ id: 'leaf', incarnation: '' }] },
    member: true,
  },
  {
    name: 'internal',
    repo: internal,
    facts: affiliated,
    qualification: qualified,
    role: 'read',
    sources: [internalRead],
    legacyRead: false,
  },
  { name: 'internal absent subject', repo: internal, facts: affiliated },
  {
    name: 'internal other user',
    repo: internal,
    facts: affiliated,
    qualification: { ...qualified, subject: 'bob' },
  },
  {
    name: 'internal other enterprise',
    repo: internal,
    facts: affiliated,
    qualification: { ...qualified, enterprise: 'enterprise:two' },
  },
  {
    name: 'internal detached',
    repo: internal,
    facts: { ...affiliated, enterpriseId: null },
    qualification: qualified,
  },
  {
    name: 'internal stale version',
    repo: internal,
    facts: { ...affiliated, enterpriseAffiliationVersion: 8 },
    qualification: qualified,
  },
  {
    name: 'internal foreign scope',
    repo: internal,
    facts: { ...affiliated, id: other },
    qualification: qualified,
  },
  {
    name: 'internal version zero',
    repo: { visibility: { ...internal.visibility, affiliationVersion: 0 } },
    facts: { ...affiliated, enterpriseAffiliationVersion: undefined },
    qualification: qualified,
    role: 'read',
    sources: [internalRead],
    legacyRead: false,
  },
  ...roles.flatMap((role) =>
    [false, true].map((archived) => ({
      name: role + (archived ? ' archived' : ' active'),
      repo: { archived, directReaders: [user], directRoles: [grant(role)] },
      role,
      outside: true,
      sources: [direct(role)],
    })),
  ),
]
const lifecycle: Array<Decision> = [
  {
    name: 'joined',
    repo: assigned,
    facts: roster,
    member: true,
    role: 'maintain',
    sources: [direct('triage'), inherited],
  },
  {
    name: 'removed',
    repo: assigned,
    facts: { ...roster, members: [] },
    role: 'triage',
    outside: true,
    sources: [direct('triage')],
  },
  {
    name: 'rejoined after recreation',
    repo: assigned,
    facts: { ...roster, teams: [leaf, parent, { ...root, incarnation: 'v4' }] },
    member: true,
    role: 'triage',
    sources: [direct('triage')],
  },
  {
    name: 'direct revoked',
    repo: { teamReads: assigned.teamReads },
    facts: { ...roster, teams: [leaf, parent, { ...root, incarnation: 'v4' }] },
    member: true,
  },
]

const histories = [
  ...cases.map((s) => [s]),
  [
    lifecycle[1],
    { name: 'revoked outside with summary', repo: { directReaders: [user] }, summary: true },
    lifecycle[1],
  ],
  [...lifecycle, lifecycle[3]],
  [false, true, false].map((archived) => ({
    name: 'archive cycle',
    repo: { ...assigned, archived },
    facts: roster,
    member: true,
    role: 'maintain' as const,
    sources: [direct('triage'), inherited],
  })),
]
function expectedDecision(s: Decision) {
  const [canRead, triageRole, writeRole, maintainRole, canManageAccess] =
    capabilities[s.role ?? 'none']
  const active = !s.repo?.archived
  return {
    role: s.role ?? 'none',
    owner: s.owner ?? false,
    organizationMember: s.member ?? false,
    publicSummary: s.public ?? false,
    sources: s.sources ?? [],
    triageRole,
    writeRole,
    maintainRole,
    summaryOnly: s.summary ?? false,
    canRead,
    canTriage: active && triageRole,
    canWrite: active && writeRole,
    canMaintain: active && maintainRole,
    canManageAccess,
    external: s.outside && canRead ? [{ id: 'r', ownerId: org, name: 'Shared', role: s.role }] : [],
    outsideCollaborator: s.outside ?? false,
    summaryEntry: s.public ?? false,
    readEntry: s.legacyRead ?? canRead,
  }
}
oracleProperty<Array<Decision>, unknown>({
  id: 'IAM-REPO-ACCESS-01',
  law: {
    statement:
      'Re-evaluate the strongest current grant, summary visibility and each action on every read.',
    authority: 'IAM role and affiliation evidence, Repository disclosure and archive policy',
    limits: 'Pure decisions on supplied facts. No persistence.',
  },
  owns: [
    'src/contexts/governance/domain/iam-authorization-permission.policy.ts#resolveRepositoryRole',
    'src/contexts/collaboration/contracts/repository-permission.schema.ts#effectiveRepositoryPermission',
    'src/contexts/collaboration/contracts/repository-permission.schema.ts#canReadRepository',
    'src/contexts/collaboration/domain/repository-access.policy.ts#repositoryActions',
    'src/contexts/collaboration/domain/repository-access.policy.ts#canReadPublicRepositorySummary',
  ],
  histories,
  label: (steps) => steps[0].name,
  model: (steps) => steps.map(expectedDecision),
  driver(steps, observe) {
    for (const s of steps) {
      const repo = { ownerId: org, ...s.repo }
      const q = s.qualification
      try {
        const result = effectiveRepositoryPermission(
          repo,
          user,
          s.facts,
          q && { subject: q.subject, enterprises: new Set([q.enterprise]) },
        )
        observe('permission', {
          ...result,
          external: directory.outsideRepositoryEntry(
            'r',
            { ...repo, name: 'Shared' },
            user,
            s.facts,
          ),
          role: 'role' in result ? (result.role ?? 'none') : 'missing',
          summaryEntry: canReadPublicRepositorySummary(repo),
          readEntry: canReadRepository(repo, user, s.facts, [user]),
        })
      } catch {
        observe('permission', 'failed to decide')
      }
    }
  },
  check: (_, trace, model) =>
    differs(
      'permission',
      'IAM-REPO-ACCESS-01',
      trace.map((row) => row.value),
      model,
    ) ?? pass,
  calibrations: [
    {
      name: 'unauthorized read',
      law: 'IAM-REPO-ACCESS-01',
      history: { enumerated: 0 },
      corrupt: () => [
        { checkpoint: 'permission', value: { ...expectedDecision(cases[0]), canRead: true } },
      ],
    },
  ],
})
