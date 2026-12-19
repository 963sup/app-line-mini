/*
# 治理名冊與 Owner 異動

## Purpose

名冊變更不得自行授予管理權或移除最後有效 Owner。

## Scope

帳戶異動服務、資格別名及邀請加入。同時觀察結果、版本與寫入意圖。

## Laws

### IAM-ROSTER-01

只有當前直接 Owner 可變更名冊與指派。異動以當前版本提交，重送不重寫。新增成員或接受邀請不能復活失效指派。

## Authority

[治理名冊](../../../src/contexts/governance/iam/model.md)

## Invariants

至少一位在籍 Owner。轉移保留原成員，撤銷 Owner 不撤銷成員，移除成員同時清理其指派。

## State Transitions

新增、授予、撤銷、轉移、移除與重送。每步以獨立的已知快照重播。

## Edge Cases

錯誤作用域、過期版本、最後 Owner、失效指派、寫入衝突及拒絕回呼。

## Counterexamples

校準將最後 Owner 撤銷錯報為成功。

## Known Limitations

替代儲存埠驗證提交意圖，資料庫交易另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  joinInvitedMembership,
  ownershipServices,
} from '../../../src/contexts/governance/organization/application/services/ownership/ownership.ts'
import { changeOwnerEligibility } from '../../../src/contexts/governance/organization/application/commands/membership/change-owner-eligibility.ts'
import { changeOwnership } from '../../../src/contexts/governance/organization/domain/ownership/ownership.ts'
import type { OwnershipAction } from '../../../src/contexts/governance/organization/domain/ownership/ownership.ts'

const law = 'IAM-ROSTER-01'
const id = 'organization:x'
type Scenario = [
  string,
  string,
  OwnershipAction | 'revoke-owner' | 'invite',
  string,
  string,
  string?,
  string?,
]
// Members, direct assignments, intent, target, expected status, optional replacement.
const cases: Record<string, Scenario> = {
  last: ['ab', 'a', 'remove', 'a', 'last-owner'],
  leave: ['ab', 'a', 'remove-member', 'a', 'last-owner'],
  orphan: ['ab', 'ac', 'remove', 'a', 'last-owner'],
  add: ['a', 'a', 'add-member', 'b', 'ok', 'ab', 'a'],
  ownerReplay: ['ab', 'ab', 'add-member', 'b', 'ok'],
  replay: ['ab', 'a', 'add-member', 'b', 'ok'],
  stale: ['ab', 'a', 'grant', 'b', 'conflict'],
  wrong: ['ab', 'a', 'grant', 'b', 'forbidden'],
  denied: ['ab', 'a', 'grant', 'b', 'forbidden'],
  nonowner: ['ab', 'b', 'grant', 'a', 'forbidden'],
  absent: ['b', 'ab', 'grant', 'b', 'forbidden'],
  unknown: ['a', 'a', 'add-member', 'b', 'invalid'],
  dormant: ['a', 'ab', 'add-member', 'b', 'invalid'],
  invitation: ['a', 'ab', 'invite', 'b', 'rejected'],
  accepted: ['a', 'a', 'invite', 'b', 'joined', 'ab', 'a'],
  joined: ['ab', 'a', 'invite', 'b', 'joined'],
  grant: ['ab', 'a', 'grant', 'b', 'ok', 'ab', 'ab'],
  again: ['ab', 'ab', 'grant', 'b', 'ok'],
  remove: ['ab', 'ab', 'remove', 'b', 'ok', 'ab', 'a'],
  alias: ['ab', 'ab', 'revoke-owner', 'a', 'ok', 'ab', 'b'],
  eject: ['abc', 'ab', 'remove-member', 'b', 'ok', 'ac', 'a'],
  transfer: ['abc', 'ac', 'transfer', 'b', 'ok', 'abc', 'cb'],
  existing: ['ab', 'ab', 'transfer', 'b', 'ok', 'ab', 'b'],
  self: ['ab', 'ab', 'transfer', 'a', 'ok'],
  missing: ['a', 'a', 'transfer', 'b', 'invalid'],
  invalid: ['a', 'a', 'grant', 'b', 'invalid'],
  conflict: ['ab', 'a', 'grant', 'b', 'conflict', 'ab', 'ab'],
  overflow: ['ab', 'a', 'grant', 'b', 'conflict'],
}
const names = Object.keys(cases)
const unused = () => {
  throw Error('unexpected port')
}
async function run(key: string) {
  const [members, owners, action, userId] = cases[key]
  const version = key === 'overflow' ? Number.MAX_SAFE_INTEGER : 7
  const current = {
    kind: 'Organization' as const,
    id: key === 'wrong' ? 'organization:y' : id,
    version,
    members: members.split(''),
    directOwners: owners.split(''),
  }
  const read = () => Promise.resolve(current)
  const writes: Array<unknown> = []
  const service = ownershipServices(
    {
      read,
      create: unused,
      createEnterprise: unused,
      matchesCreation: unused,
      save: unused,
      remove: unused,
      replace: (account, v, facts, verify) => {
        writes.push([
          account,
          v,
          facts.members.join(''),
          facts.directOwners.join(''),
          verify ?? null,
        ])
        return Promise.resolve(key !== 'conflict')
      },
    },
    () => key !== 'denied',
    () => Promise.resolve(key !== 'unknown'),
  )
  if (action === 'invite') {
    const ok = await joinInvitedMembership(id, userId, version, {
      read,
      save: (account, v, next) => {
        writes.push([account, v, next.join(''), owners, null])
        return Promise.resolve(true)
      },
      publishAccessChange: (uid) => writes.push(uid),
    })
    return [ok ? 'joined' : 'rejected', null, writes]
  }
  const proposal = changeOwnership(
    current,
    action === 'revoke-owner' ? 'remove' : action,
    'a',
    userId,
  )
  const args = { accountId: id, userId, expectedVersion: key === 'stale' ? 6 : version }
  const result =
    action === 'revoke-owner'
      ? await changeOwnerEligibility('a', { ...args, action }, service.change)
      : await service.change('a', { ...args, action })
  return [result.status, result.status === 'ok' ? result.version : null, writes, proposal === null]
}
oracleProperty<Array<string>, unknown>({
  id: law,
  law: {
    statement: '直接 Owner 才能異動。保留最後 Owner，加入不復活失效指派。',
    authority: 'src/contexts/governance/iam/model.md',
    limits: '替代儲存埠觀察寫入。',
  },
  owns: [
    'src/contexts/governance/organization/domain/ownership/ownership.ts#admitDirectMember',
    'src/contexts/governance/organization/domain/ownership/ownership.ts#decideRosterChange',
    'src/contexts/governance/organization/domain/ownership/ownership.ts#effectiveDirectOwners',
    'src/contexts/governance/organization/domain/ownership/ownership.ts#permitsOwnerAction',
    'src/contexts/governance/organization/domain/ownership/ownership.ts#changeOwnership',
    'src/contexts/governance/organization/domain/ownership/ownership.ts#preservesOwner',
    'src/contexts/governance/organization/domain/ownership/ownership.ts#mayManageOwners',
  ],
  histories: {
    arbitrary: fc.array(fc.constantFrom(...names), { minLength: 1, maxLength: 32 }),
    runs: 40,
    fixedSeeds: [42],
    fixed: [
      { name: '異動矩陣', history: names },
      { name: '最後一人', history: ['last', 'leave', 'orphan'] },
    ],
  },
  model(h) {
    return h.map((key) => {
      const [, , action, target, status, m, o] = cases[key]
      const writes: Array<unknown> = m
        ? [[id, 7, m, o, action === 'add-member' ? target : null]]
        : []
      if (key === 'accepted') writes.push('b')
      if (action === 'invite') return [status, null, writes]
      return [
        status,
        status === 'ok' ? (m ? 8 : 7) : null,
        writes,
        ['dormant', 'missing', 'invalid'].includes(key),
      ]
    })
  },
  async driver(h, observe) {
    try {
      const rows = []
      for (const k of h) rows.push(await run(k))
      observe('result', rows)
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '最後 Owner 消失',
      law,
      history: { fixed: '最後一人' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<unknown>
        value[0] = ['ok', 8, [], false]
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
