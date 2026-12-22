/*
# 企業邀請與移轉

## Purpose

防止使用已撤銷的同意或單邊移轉權限改變組織歸屬。

```ts
decideAdmission('admin', staleTransfer, organization, destination, source) // → no committed transfer
retainedApprovals(organization, currentRoster) // → former owner approvals removed
```

## Scope

組織版本、直接 Owner 資格及歸附補丁。

## Laws

### IAM-ADMIT-01

同意者須持續為組織 Owner。移轉需雙企業 Owner。舊版本不能提交，成功須清除舊連結與邀請。

## Authority

[組織模型](../../../docs/domain/organization.model.md#model)

## Invariants

不符合條件時不產生補丁。

## State Transitions

同意後撤權與復職、確認加入、跨企業移轉。

## Edge Cases

兩端資格不一致及舊版本。

## Counterexamples

撤權復職後沿用舊同意。

## Known Limitations

持久化的競爭提交由 Playwright 測試。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import {
  affiliationRows,
  decideAdmission,
  retainedApprovals,
} from '../../../src/contexts/governance/domain/organization-structure-admission.policy.ts'

const law = 'IAM-ADMIT-01'
const flags = fc.record({
  transfer: fc.boolean(),
  targetOwner: fc.boolean(),
  sourceOwner: fc.boolean(),
  revoked: fc.boolean(),
  stale: fc.boolean(),
})
type Case = typeof flags extends fc.Arbitrary<infer T> ? T : never
const valid = {
  transfer: false,
  targetOwner: true,
  sourceOwner: true,
  revoked: false,
  stale: false,
}
const joined = {
  status: 'save',
  patch: { enterpriseId: 'enterprise:b', linkedTeams: [], invitations: [] },
}
const forbidden = { status: 'forbidden' },
  conflict = { status: 'conflict' }
const enterpriseId = 'enterprise:b',
  accountId = 'organization:x'
const pending = { enterpriseId, delivery: 1 },
  approved = { ...pending, approvedBy: 'alice' },
  other = { enterpriseId: 'enterprise:c', delivery: 2 }
const target = {
  kind: 'Enterprise' as const,
  id: enterpriseId,
  version: 2,
  members: ['admin'],
  directOwners: ['admin'],
}
const blank = {
  kind: 'Organization' as const,
  id: accountId,
  version: 4,
  members: ['alice', 'bob'],
  directOwners: ['alice', 'bob'],
}
const org = { ...blank, invitations: [other, pending] }
const accepted = { ...blank, invitations: [other, approved] }
const linked = { ...blank, enterpriseId }
const base = { action: 'admission' as const, accountId, enterpriseId, expectedVersion: 4 }
const confirm = { ...base, operation: 'confirm' as const }
const transfer = { ...base, operation: 'transfer' as const, sourceId: enterpriseId }
const roster = { members: ['bob'], directOwners: ['bob'] }
const save = (...invitations: Array<typeof pending>) => ({ status: 'save', patch: { invitations } })
const row = { id: accountId, version: 4, delivery: 1 }
const matrix: Array<[string, unknown, () => unknown]> = [
  [
    '目標不存在',
    forbidden,
    () => decideAdmission('admin', confirm, accepted, undefined, undefined),
  ],
  [
    '前任核准者不再有效',
    save(other),
    () =>
      decideAdmission(
        'admin',
        { ...base, operation: 'cancel' },
        { ...accepted, ...roster },
        target,
        undefined,
      ),
  ],
  [
    '撤權後可重新邀請操作',
    [{ ...row, operations: ['resend', 'cancel'] }],
    () => affiliationRows(target, [{ ...accepted, ...roster }]),
  ],
  [
    '排除其他企業的組織',
    [],
    () => affiliationRows(target, [{ ...linked, enterpriseId: other.enterpriseId }]),
  ],
  ['組織不存在', forbidden, () => decideAdmission('admin', confirm, undefined, target, undefined)],
  [
    '錯誤組織',
    forbidden,
    () =>
      decideAdmission('admin', confirm, { ...accepted, id: 'organization:y' }, target, undefined),
  ],
  [
    '錯誤目標',
    forbidden,
    () => decideAdmission('admin', confirm, accepted, { ...target, id: 'enterprise:x' }, undefined),
  ],
  ['來源不存在', forbidden, () => decideAdmission('admin', transfer, linked, target, undefined)],
  [
    '來源不符',
    forbidden,
    () =>
      decideAdmission('admin', { ...transfer, sourceId: 'enterprise:c' }, linked, target, target),
  ],
  [
    '原地移轉',
    { status: 'invalid' },
    () => decideAdmission('admin', transfer, linked, target, target),
  ],
  [
    '已歸附',
    conflict,
    () => decideAdmission('admin', confirm, { ...accepted, enterpriseId }, target, undefined),
  ],
  [
    '邀請',
    save(pending),
    () =>
      decideAdmission(
        'admin',
        { ...base, operation: 'invite', expectedVersion: 2 },
        blank,
        target,
        undefined,
      ),
  ],
  [
    '重複邀請',
    conflict,
    () =>
      decideAdmission(
        'admin',
        { ...base, operation: 'invite', expectedVersion: 2 },
        org,
        target,
        undefined,
      ),
  ],
  ['未邀請', conflict, () => decideAdmission('admin', confirm, blank, target, undefined)],
  [
    '重送',
    save(other, { enterpriseId, delivery: 2 }),
    () => decideAdmission('admin', { ...base, operation: 'resend' }, org, target, undefined),
  ],
  [
    '取消',
    save(other),
    () => decideAdmission('admin', { ...base, operation: 'cancel' }, org, target, undefined),
  ],
  [
    '核准',
    save(other, approved),
    () => decideAdmission('alice', { ...base, operation: 'approve' }, org, target, undefined),
  ],
  [
    '同意後取消',
    conflict,
    () => decideAdmission('admin', { ...base, operation: 'cancel' }, accepted, target, undefined),
  ],
  [
    '撤銷資格',
    forbidden,
    () => decideAdmission('admin', confirm, { ...accepted, ...roster }, target, undefined),
  ],
  [
    '待核准清單',
    [{ ...row, operations: ['resend', 'cancel'] }],
    () => affiliationRows(target, [org]),
  ],
  ['待確認清單', [{ ...row, operations: ['confirm'] }], () => affiliationRows(target, [accepted])],
  [
    '收件清單',
    [
      { ...row, id: other.enterpriseId, delivery: 2, operations: ['approve'] },
      { ...row, id: enterpriseId, operations: [] },
    ],
    () => affiliationRows(accepted, []),
  ],
  [
    '已加入清單',
    [{ id: accountId, version: 4, operations: ['transfer'] }],
    () => affiliationRows(target, [linked, { ...linked, enterpriseId: other.enterpriseId }, blank]),
  ],
  ['已加入不顯示邀請', [], () => affiliationRows(linked, [])],
  ['無邀請', {}, () => retainedApprovals(blank, roster)],
  ['保留同意', { invitations: [other, approved] }, () => retainedApprovals(accepted, blank)],
  ['撤銷同意', { invitations: [other, pending] }, () => retainedApprovals(accepted, roster)],
]
function run(h: Case) {
  const enterprise = (id: string, owner: boolean) => ({
    kind: 'Enterprise' as const,
    id,
    version: 1,
    members: ['admin', 'other'],
    directOwners: [owner ? 'admin' : 'other'],
  })
  const destination = enterprise('enterprise:b', h.targetOwner),
    source = enterprise('enterprise:a', h.sourceOwner)
  const organization = {
    kind: 'Organization' as const,
    id: 'organization:x',
    version: 4,
    members: ['alice', 'bob'],
    directOwners: ['alice', 'bob'],
    invitations: [{ enterpriseId: destination.id, delivery: 1, approvedBy: 'alice' }],
  }
  const current = h.transfer
    ? {
        ...organization,
        enterpriseId: source.id,
        invitations: [],
        linkedTeams: ['enterprise:a/team'],
      }
    : h.revoked
      ? {
          ...organization,
          ...retainedApprovals(organization, {
            members: organization.members,
            directOwners: ['bob'],
          }),
        }
      : organization
  return decideAdmission(
    'admin',
    {
      action: 'admission',
      accountId: organization.id,
      enterpriseId: destination.id,
      expectedVersion: h.stale ? 3 : 4,
      ...(h.transfer
        ? { operation: 'transfer' as const, sourceId: source.id }
        : { operation: 'confirm' as const }),
    },
    current,
    destination,
    source,
  )
}
oracleProperty<Case | string, unknown>({
  id: law,
  law: {
    statement: '撤權復職不得恢復同意，移轉必須雙端授權並清空舊連結。',
    authority: 'docs/domain/organization.model.md#model',
    limits: '來源判定及撤權補丁。',
  },
  owns: [
    'src/contexts/governance/domain/organization-structure-admission.policy.ts#affiliationRows',
    'src/contexts/governance/domain/organization-structure-admission.policy.ts#decideAdmission',
    'src/contexts/governance/domain/organization-structure-admission.policy.ts#retainedApprovals',
  ],
  histories: {
    arbitrary: fc.oneof(flags, fc.constantFrom(...matrix.map(([name]) => name))),
    fixedSeeds: [42],
    runs: 100,
    fixed: [
      ...matrix.map(([name]) => ({ name, history: name })),
      { name: '撤權', history: { ...valid, revoked: true } },
      { name: '移轉', history: { ...valid, transfer: true } },
      { name: '確認', history: valid },
      { name: '單端', history: { ...valid, transfer: true, sourceOwner: false } },
    ],
  },
  model: (h) =>
    typeof h === 'string'
      ? matrix.find(([name]) => name === h)?.[1]
      : !h.targetOwner || (h.transfer && !h.sourceOwner)
        ? { status: 'forbidden' }
        : h.stale || (!h.transfer && h.revoked)
          ? { status: 'conflict' }
          : joined,
  driver(h, observe) {
    try {
      observe('result', typeof h === 'string' ? matrix.find(([name]) => name === h)?.[2]() : run(h))
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, value) =>
    differs('result', law, trace, [{ checkpoint: 'result', value }]) ?? pass,
  calibrations: [
    {
      name: '撤權後加入',
      law,
      history: { fixed: '撤權' },
      corrupt() {
        return [{ checkpoint: 'result', value: joined }]
      },
    },
  ],
})
