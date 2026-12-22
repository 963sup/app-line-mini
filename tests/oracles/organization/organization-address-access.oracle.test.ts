/*
# 帳戶及團隊網址資格

## Purpose

限制可用於解析的名稱與團隊世代，防止不同帳戶的名冊互相補足資格。

```ts
canResolveUsername(viewer, organization, facts) // → false without current membership
teamAddressGeneration('u', org, 't', account, 'resolve') // → current generation only for a matching team and eligible subject
```

## Scope

個人及組織名稱的讀取資格，企業與組織團隊的當前網址世代。

## Laws

### ORG-ADDR-01

公開個人名稱需有檢視者，組織名稱需現有成員。團隊網址的帳戶、完整團隊身分及有效資格必須同源，僅回傳該團隊當前世代。

## Authority

[公開名稱與網址](../../../docs/domain/organization.model.md#domain-username-cases)

## Invariants

團隊解析需同時具有帳戶與團隊成員資格。企業管理查閱與更名依有效直接 Owner 判定。組織團隊更名由組織 Owner 或當前維護者執行。不得修改輸入。

## State Transitions

以不同快照比較重新建立、成員撤銷及管理資格變更。

## Edge Cases

缺少來源、持有當前世代的維護者、錯誤的帳戶或識別碼、同名不同來源。

## Counterexamples

以其他帳戶提供的名冊取得網址。失去成員資格的 Owner 仍可使用舊團隊。

## Known Limitations

不驗證上游身分、管理者入口、別名反查、跨來源快照或交易提交。

## Unresolved Design Decisions

本判定範圍內無待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  canResolveUsername,
  teamAddressGeneration,
} from '../../../src/contexts/governance/domain/organization-username-address-access.policy.ts'

const id = 'ORG-ADDR-01'
const org = 'organization:a'
const enterprise = 'enterprise:b'
const members = ['u']
const user = { kind: 'User', id: 'other' } as const
const organization = { kind: 'Organization', id: org } as const
const team = {
  id: 'organization:a/t',
  ownerAccountId: org,
  name: 'ops',
  members,
  incarnation: 'g2',
}
const account = { id: org, teams: [team], members, directOwners: [] }
const division = { ...team, id: 'enterprise:b/t', ownerAccountId: enterprise }
const company = { id: enterprise, teams: [division], members, directOwners: ['u'] }
type History =
  | {
      name: string
      lookup: 'account'
      args: Parameters<typeof canResolveUsername>
      expected: boolean
    }
  | {
      name: string
      lookup: 'team'
      args: Parameters<typeof teamAddressGeneration>
      expected: string | undefined
    }

const histories: Array<History> = [
  {
    name: 'foreign roster',
    lookup: 'team',
    args: ['u', org, 't', { ...account, id: enterprise }, 'resolve'],
    expected: undefined,
  },
  {
    name: 'organization removed',
    lookup: 'account',
    args: ['u', organization, { members: ['v'] }],
    expected: false,
  },
  {
    name: 'organization visible',
    lookup: 'account',
    args: ['u', organization, { members }],
    expected: true,
  },
  { name: 'no roster', lookup: 'account', args: ['u', organization], expected: false },
  { name: 'public profile', lookup: 'account', args: ['u', user], expected: true },
  { name: 'anonymous', lookup: 'account', args: [' ', user, { members: [' '] }], expected: false },
  { name: 'current', lookup: 'team', args: ['u', org, 't', account, 'resolve'], expected: 'g2' },
  {
    name: 'recreated',
    lookup: 'team',
    args: ['u', org, 't', { ...account, teams: [{ ...team, incarnation: 'g3' }] }, 'read'],
    expected: 'g3',
  },
  {
    name: 'maintainer generation',
    lookup: 'team',
    args: [
      'u',
      org,
      't',
      {
        ...account,
        teams: [
          {
            incarnation: 'gen',
            id: team.id,
            ownerAccountId: org,
            members,
            maintainers: ['u'],
            name: 'ops',
          },
        ],
      },
      'change',
    ],
    expected: 'gen',
  },
  {
    name: 'other id',
    lookup: 'team',
    args: ['u', org, 'different', account, 'resolve'],
    expected: undefined,
  },
  {
    name: 'wrong team owner',
    lookup: 'team',
    args: [
      'u',
      org,
      't',
      { ...account, teams: [{ ...team, ownerAccountId: enterprise }] },
      'resolve',
    ],
    expected: undefined,
  },
  {
    name: 'different prefix',
    lookup: 'team',
    args: ['u', org, 't', { ...account, teams: [{ ...team, id: division.id }] }, 'resolve'],
    expected: undefined,
  },
  {
    name: 'deleted',
    lookup: 'team',
    args: ['u', org, 't', undefined, 'resolve'],
    expected: undefined,
  },
  {
    name: 'empty roster',
    lookup: 'team',
    args: ['u', org, 't', { id: org, members, directOwners: [] }, 'resolve'],
    expected: undefined,
  },
  {
    name: 'account revoked',
    lookup: 'team',
    args: ['u', org, 't', { ...account, members: [] }, 'resolve'],
    expected: undefined,
  },
  {
    name: 'organization owner outside team',
    lookup: 'team',
    args: [
      'u',
      org,
      't',
      { ...account, directOwners: ['u'], teams: [{ ...team, members: [] }] },
      'change',
    ],
    expected: 'g2',
  },
  {
    name: 'ordinary organization member cannot rename',
    lookup: 'team',
    args: ['u', org, 't', account, 'change'],
    expected: undefined,
  },
  {
    name: 'revoked team maintainer cannot rename',
    lookup: 'team',
    args: [
      'u',
      org,
      't',
      { ...account, teams: [{ ...team, members: [], maintainers: ['u'] }] },
      'change',
    ],
    expected: undefined,
  },
  {
    name: 'organization owner can read settings without joining',
    lookup: 'team',
    args: [
      'u',
      org,
      't',
      { ...account, directOwners: ['u'], teams: [{ ...team, members: [] }] },
      'read',
    ],
    expected: 'g2',
  },
  {
    name: 'enterprise viewer',
    lookup: 'team',
    args: ['u', enterprise, 't', { ...company, directOwners: [] }, 'resolve'],
    expected: 'g2',
  },
  {
    name: 'enterprise owner outside team',
    lookup: 'team',
    args: ['u', enterprise, 't', { ...company, teams: [{ ...division, members: [] }] }, 'resolve'],
    expected: undefined,
  },
  {
    name: 'owner maintenance',
    lookup: 'team',
    args: ['u', enterprise, 't', { ...company, teams: [{ ...division, members: [] }] }, 'read'],
    expected: 'g2',
  },
  {
    name: 'member cannot rename',
    lookup: 'team',
    args: ['u', enterprise, 't', { ...company, directOwners: [] }, 'change'],
    expected: undefined,
  },
  {
    name: 'revoked owner',
    lookup: 'team',
    args: ['u', enterprise, 't', { ...company, members: [] }, 'change'],
    expected: undefined,
  },
  {
    name: 'select exact team',
    lookup: 'team',
    args: [
      'u',
      org,
      't',
      { ...account, teams: [{ ...team, id: org + '/x', incarnation: 'g0' }, team] },
      'resolve',
    ],
    expected: 'g2',
  },
]

oracleProperty<History, unknown>({
  id,
  law: {
    statement: '網址只可依當前帳戶及同一團隊的有效資格解析或管理。',
    authority: 'docs/domain/organization.model.md#domain-username-cases',
    limits: '資格與世代，未含入口與持久化。',
  },
  owns: [
    'src/contexts/governance/domain/organization-username-address-access.policy.ts#canResolveUsername',
    'src/contexts/governance/domain/organization-username-address-access.policy.ts#teamAddressGeneration',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h.args],
  driver(h, observe) {
    const input = structuredClone(h)
    let result: unknown
    try {
      result =
        input.lookup === 'account'
          ? canResolveUsername(...input.args)
          : teamAddressGeneration(...input.args)
    } catch {
      result = 'unexpected exception'
    }
    observe('access', [result, input.args])
  },
  check: (_, trace, expected) =>
    differs('access', id, trace, [{ checkpoint: 'access', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'foreign roster supplied a generation',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'access', value: ['g2', histories[0].args] }],
    },
    {
      name: 'revoked member saw a name',
      law: id,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'access', value: [true, histories[1].args] }],
    },
  ],
})
