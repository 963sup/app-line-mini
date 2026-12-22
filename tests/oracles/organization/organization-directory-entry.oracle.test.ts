/*
# 帳戶與團隊目錄資格

## Purpose

確保目錄只顯示本人有效的帳戶與團隊。

```ts
canEnterTeam('u', selected, owner, roster) // → false when the user is absent from the team roster
listMyAccounts('u', { accountId: org }, ports) // → selected account must have membership evidence
```

## Scope

從私人帳戶的請求及回傳身分、名冊證據到帳戶選取及企業連結團隊。

## Laws

### IAM-DIR-01

選取帳戶需要本人證據。團隊需同時在選定帳戶、來源帳戶與團隊名冊。額外篩選只能縮小集合。

## Authority

[目錄資格](../../../docs/domain/organization.model.md#model)

## Invariants

拒絕選取時不得查詢團隊。來源帳戶與選定帳戶獨立驗證。

## State Transitions

加入、撤銷各層資格、重新加入及額外拒絕。

## Edge Cases

他人名冊、空團隊、企業連結及允許全部的回呼。

## Counterexamples

校準加入無資格的團隊與錯置的私人帳戶。

## Known Limitations

以替代讀取驗證 IAM 查詢。資料庫快照隔離另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { readAccount } from '../../../src/contexts/governance/application/organization-read-account.query.ts'
import { listMyAccounts } from '../../../src/contexts/governance/application/organization-list-my-accounts.query.ts'
import { visibleTeams } from '../../../src/contexts/governance/application/organization-visible-teams.query.ts'
import {
  canEnterAccount,
  canEnterTeam,
} from '../../../src/contexts/governance/domain/organization-membership-access-directory.policy.ts'

// Subject, selection, response, extra restriction, expected reads and result.
const denied = { status: 'forbidden' }
const mine = { status: 'ok', account: { id: 'u', createdAt: 'day' } }
const privateCases = [
  ['u', 'v', 'v', true, [], denied],
  ['u', 'u', 'v', true, ['u'], denied],
  ['u', undefined, 'u', true, ['u'], mine],
  ['u', 'u', 'u', false, [], denied],
  ['u', 'u', null, true, ['u'], { status: 'unauthenticated' }],
  ['', '', '', true, [], denied],
  ['u', 'u', 'u', true, ['u'], mine],
  ['u', '', 'u', true, [], denied],
] as const
async function privateEntry(m: number) {
  const [subject, accountId, response, allowed] = privateCases[m % privateCases.length]
  const reads: Array<string> = []
  const result = await readAccount({ subject }, accountId === undefined ? {} : { accountId }, {
    ...(m % 8 === 6 ? {} : { canRead: () => allowed }),
    find(id) {
      reads.push(id)
      return Promise.resolve(
        response === null ? null : { id: response, createdAt: 'day', hidden: true },
      )
    },
  })
  return [reads, result]
}
const law = 'IAM-DIR-01'
const org = 'organization:a'
const ent = 'enterprise:b'
const all = Array.from({ length: 32 }, (_, i) => i)
oracleProperty<Array<number>, unknown>({
  id: law,
  law: {
    statement: '帳戶及團隊須具當前名冊資格，回呼只能限縮。',
    authority: 'docs/domain/organization.model.md#model',
    limits: '只驗證目錄查詢。',
  },
  owns: [
    'src/contexts/governance/application/organization-read-account.query.ts#readAccount',
    'src/contexts/governance/domain/organization-membership-access-directory.policy.ts#canEnterAccount',
    'src/contexts/governance/domain/organization-membership-access-directory.policy.ts#canEnterTeam',
  ],
  histories: {
    arbitrary: fc.array(fc.integer({ min: 0, max: 31 }), { minLength: 1, maxLength: 32 }),
    fixedSeeds: [42],
    runs: 32,
    fixed: [
      { name: '名冊組合', history: all },
      { name: '撤權', history: [31, 27, 29, 23, 15, 30, 31] },
    ],
  },
  model(h) {
    return h.map((m) => [
      Boolean(m & 1),
      (m & 14) === 14,
      (m & 17) === 17 ? 'ok' : 'forbidden',
      Number((m & 17) === 17),
      (m & 30) === 30 ? ['t'] : [],
      privateCases[m % privateCases.length].slice(4),
    ])
  },
  async driver(h, observe) {
    for (const m of h) {
      const row = m & 1 ? 'u' : 'v'
      const selected = m & 2 ? ['u'] : ['v']
      const owner = m & 4 ? ['u'] : ['v']
      const roster = m & 8 ? ['u'] : []
      const filter = () => Boolean(m & 16)
      let reads = 0
      const result = await listMyAccounts(
        'u',
        { accountId: org },
        {
          personalAccount: () => Promise.resolve({ displayName: 'U' }),
          memberships: () =>
            Promise.resolve([{ id: org, kind: 'Organization', memberId: row, name: 'A' }]),
          canEnterAccount: filter,
          listTeams: () => {
            reads++
            return Promise.resolve([])
          },
        },
      )
      const teams = await visibleTeams(
        'u',
        org,
        (id) =>
          Promise.resolve(
            id === org
              ? {
                  id,
                  kind: 'Organization',
                  members: selected,
                  directOwners: [],
                  version: 1,
                  enterpriseId: ent,
                  linkedTeams: ['t'],
                }
              : {
                  id,
                  kind: 'Enterprise',
                  members: owner,
                  directOwners: [],
                  version: 1,
                  teams: [
                    {
                      visible: true as const,
                      incarnation: 'gen',
                      id: 't',
                      name: 'T',
                      members: roster,
                      ownerAccountId: ent,
                    },
                  ],
                },
          ),
        filter,
      )
      observe('entry', [
        canEnterAccount('u', row),
        canEnterTeam('u', selected, owner, roster),
        result.status,
        reads,
        teams.map((t) => t.id),
        await privateEntry(m),
      ])
    }
  },
  check: (_, trace, expected) =>
    differs(
      'entry',
      law,
      trace,
      (expected as Array<unknown>).map((value) => ({ checkpoint: 'entry', value })),
    ) ?? pass,
  calibrations: [
    {
      name: '洩露他人帳戶',
      law,
      history: { fixed: '名冊組合' },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[1].value as Array<unknown>)[5] = [
          ['u'],
          { status: 'ok', account: { id: 'v', createdAt: 'day' } },
        ]
        return copy
      },
    },
    {
      name: '撤銷來源後仍可見',
      law,
      history: { fixed: '撤權' },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[1].value as Array<unknown>)[4] = ['t']
        return copy
      },
    },
  ],
})
