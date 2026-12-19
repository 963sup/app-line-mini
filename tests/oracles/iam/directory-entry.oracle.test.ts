/*
# 帳戶與團隊目錄資格

## Purpose

確保目錄只顯示本人有效的帳戶與團隊。

## Scope

從名冊證據到帳戶選取及企業連結團隊。

## Laws

### IAM-DIR-01

選取帳戶需要本人證據。團隊需同時在選定帳戶、來源帳戶與團隊名冊。額外篩選只能縮小集合。

## Authority

[目錄資格](../../../src/contexts/iam/model.md)

## Invariants

拒絕選取時不得查詢團隊。來源帳戶與選定帳戶獨立驗證。

## State Transitions

加入、撤銷各層資格、重新加入及額外拒絕。

## Edge Cases

他人名冊、空團隊、企業連結及允許全部的回呼。

## Counterexamples

校準將沒有來源名冊資格的團隊加入清單。

## Known Limitations

以替代讀取驗證 IAM 查詢。資料庫快照隔離另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { listMyAccounts } from '../../../src/contexts/iam/application/queries/directory/list-my-accounts.ts'
import { visibleTeams } from '../../../src/contexts/iam/application/queries/team/visible-teams.ts'
import { canEnterTeam } from '../../../src/contexts/iam/domain/relationship/access-team-entry.ts'
import { canEnterAccount } from '../../../src/contexts/iam/domain/relationship/access-account-entry.ts'

const law = 'IAM-DIR-01'
const org = 'organization:a'
const ent = 'enterprise:b'
const all = Array.from({ length: 32 }, (_, i) => i)
oracleProperty<Array<number>, unknown>({
  id: law,
  law: {
    statement: '帳戶及團隊須具當前名冊資格，回呼只能限縮。',
    authority: 'src/contexts/iam/model.md',
    limits: '只驗證目錄查詢。',
  },
  owns: [
    'src/contexts/iam/domain/relationship/access-account-entry.ts#canEnterAccount',
    'src/contexts/iam/domain/relationship/access-team-entry.ts#canEnterTeam',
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
                  teams: [{ id: 't', name: 'T', members: roster, ownerAccountId: ent }],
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
      name: '撤銷來源後仍可見',
      law,
      history: { fixed: '撤權' },
      corrupt(trace) {
        return trace.map((event, i) =>
          i === 1 ? { ...event, value: [true, false, 'ok', 1, ['t']] } : event,
        )
      },
    },
  ],
})
