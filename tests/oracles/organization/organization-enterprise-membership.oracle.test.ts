/*
# 一般使用者的企業有效組織資格

## Purpose

依本人目前有效組織推導企業資格，避免撤銷一個來源時誤刪其他資格。

```ts
enterpriseMembershipSources('u', rows) // → one source per qualifying organization
membershipDirectory('u', direct, organizations) // → loses enterprise membership when last qualifying source disappears
```

## Scope

IAM 的直接名冊、連結團隊、組織歸屬與本人目錄。只判定一般使用者。

## Laws

### IAM-ENT-01

每個企業各自合併本人當前有效的組織來源。相同組織只計一次，最後來源消失即失去該資格。企業直接名冊與獨立單庫角色不構成組織來源。

## Authority

IAM-ENT-01 依據 GitHub Enterprise Cloud 的 [組織成員資格](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-roles-in-your-enterprise/abilities-of-roles) 與 [企業團隊](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams)，揭露遵循 [Organization](../../../docs/domain/organization.model.md#model)。

## Invariants

只合併同一本人及同企業的有效組織，保留獨立單庫角色。隱藏的企業不因推導而出現在目錄。

## State Transitions

加入 A、同時由團隊加入 A、加入 B、撤銷 A、移除 B 或解除歸屬。每次由新快照重算。

## Edge Cases

不同企業、重複來源、無歸屬、未加入組織的企業直接成員。

## Counterexamples

漏算第一個來源或在最後一個來源消失後仍保留資格。

## Known Limitations

不判定 Internal Repository 讀權、特殊角色、授權政策或實際交易隔離。

## Unresolved Design Decisions

Managed Users、Guest Collaborator 及特殊管理角色另案決定。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { enterpriseMembershipSources } from '../../../src/contexts/governance/domain/organization-account-effective-membership.policy.ts'
import { membershipDirectory } from '../../../src/contexts/governance/domain/organization-account-governed-account.entity.ts'
import type { GovernedAccount } from '../../../src/contexts/governance/domain/organization-account-governed-account.entity.ts'
import type { Organization } from '../../../src/contexts/governance/domain/organization-account-organization.entity.ts'
import { canEnterAccount } from '../../../src/contexts/governance/domain/organization-membership-access-directory.policy.ts'
import { effectiveRepositoryPermission } from '../../../src/contexts/collaboration/contracts/repository-permission.schema.ts'
import { listMyAccounts } from '../../../src/contexts/governance/application/organization-list-my-accounts.query.ts'

const e = 'enterprise:e',
  other = 'enterprise:other',
  a = 'organization:a',
  b = 'organization:b',
  teamId = e + '/t'
const law = 'IAM-ENT-01'
// Each step is a source snapshot: direct A, direct B, link A, leave E roster, detach A, move B.
async function read(mask: number) {
  const base = {
    version: 1,
    directOwners: mask & 64 ? ['owner', 'u'] : ['owner'],
    members: ['owner', 'u'],
  }
  const enterprise = {
    ...base,
    id: e,
    kind: 'Enterprise' as const,
    teams: [
      {
        visible: true as const,
        incarnation: 'gen',
        id: teamId,
        name: 'Ops',
        ownerAccountId: e,
        members: ['u'],
      },
    ],
  }
  const org: Organization = {
    ...base,
    id: a,
    kind: 'Organization',
    members: mask & 1 ? base.members : ['owner'],
    enterpriseId: mask & 16 ? null : e,
    linkedTeams: mask & 4 ? [teamId] : [],
  }
  const direct = new Map<string, GovernedAccount>([
    [other, { ...base, id: other, kind: 'Enterprise' }],
  ])
  if (!(mask & 8)) direct.set(e, enterprise)
  if (mask & 1) direct.set(a, org)
  if (mask & 2)
    direct.set(b, { ...base, id: b, kind: 'Organization', enterpriseId: mask & 32 ? other : e })
  const rows = membershipDirectory('u', direct, [org])
  const sources = enterpriseMembershipSources('u', [
    ...rows,
    ...rows,
    { memberId: 'v', kind: 'Organization', id: 'organization:x', enterpriseId: e },
    { memberId: 'u', kind: 'Enterprise', id: 'organization:wrong', enterpriseId: e },
    { memberId: 'u', kind: 'Organization', id: e, enterpriseId: e },
    { memberId: 'u', kind: 'Organization', id: a, enterpriseId: b },
    { memberId: 'u', kind: 'Organization', id: b },
  ])
  const result = await listMyAccounts(
    'u',
    {},
    {
      personalAccount: () => Promise.resolve({ displayName: 'U' }),
      memberships: () => Promise.resolve(rows),
      canEnterAccount,
      listTeams: () => Promise.resolve([]),
    },
  )
  if (result.status !== 'ok') throw Error(result.status)
  const qualified = result.accounts
    .filter((x) => 'hasOrganizationMembership' in x && x.hasOrganizationMembership === true)
    .map((x) => x.id)
    .sort()
  const role = effectiveRepositoryPermission(
    { ownerId: a, directRoles: [{ uid: 'u', role: 'write' }] },
    'u',
  ).role
  return {
    sources: Object.fromEntries([...sources].map(([key, values]) => [key, [...values].sort()])),
    owned: result.accounts
      .filter((row) => row.isOwner)
      .map((row) => row.id)
      .sort(),
    qualified,
    role,
    visible: result.accounts.some((x) => x.id === e),
  }
}
oracleProperty<Array<number>, unknown>({
  id: law,
  law: {
    statement: '依本人有效組織逐企業重算，合併來源並保留獨立授權。',
    authority: 'docs/domain/organization.model.md#model',
    limits: '一般使用者的資格，非 Internal 讀權。',
  },
  owns: [
    'src/contexts/governance/domain/organization-account-effective-membership.policy.ts#enterpriseMembershipSources',
  ],
  histories: {
    arbitrary: fc.array(fc.integer({ min: 0, max: 127 }), { minLength: 1, maxLength: 8 }),
    fixedSeeds: [42],
    runs: 96,
    fixed: [
      { name: '加入與撤銷', history: [1, 5, 7, 6, 2, 0] },
      { name: '歸屬與隔離', history: [3, 35, 51, 9, 12, 8] },
      { name: 'Owner 授予、失去直接成員資格與撤銷', history: [7, 71, 68, 4] },
      { name: '只有團隊', history: [4, 20, 4, 0] },
    ],
  },
  model(history) {
    return history.map((mask) => {
      const visible = !(mask & 8)
      const first = !(mask & 16) && Boolean(mask & 1 || (mask & 4 && visible))
      const second = Boolean(mask & 2)
      const moved = Boolean(mask & 32)
      const local = [...(first ? [a] : []), ...(second && !moved ? [b] : [])]
      return {
        sources: { ...(local.length && { [e]: local }), ...(second && moved && { [other]: [b] }) },
        owned:
          mask & 64
            ? [
                other,
                ...(visible ? [e] : []),
                ...(mask & 1 ? [a] : []),
                ...(second ? [b] : []),
              ].sort()
            : [],
        qualified: [
          ...(visible && (first || (second && !moved)) ? [e] : []),
          ...(second && moved ? [other] : []),
        ],
        role: 'write',
        visible,
      }
    })
  },
  async driver(history, observe) {
    for (const mask of history) {
      try {
        observe('snapshot', await read(mask))
      } catch (error) {
        observe('snapshot', { threw: error instanceof Error ? error.name : 'unknown' })
      }
    }
  },
  check: (_, trace, expected) =>
    differs(
      'snapshot',
      law,
      trace,
      (expected as Array<unknown>).map((value) => ({ checkpoint: 'snapshot', value })),
    ) ?? pass,
  calibrations: [
    {
      name: '漏算第一個組織',
      law,
      history: { fixed: '加入與撤銷' },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[0].value as { qualified: Array<string> }).qualified = []
        return copy
      },
    },
  ],
})
