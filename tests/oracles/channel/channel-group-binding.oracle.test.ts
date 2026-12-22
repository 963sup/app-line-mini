/*
# 群組綁定世代與生效窗口

## Purpose

保護 IAM 移交 Channel 前的授權時序。

```ts
matchesBindingScope(binding, scope) // → false when owner or generation differs
changeBinding(binding, sameChange, 9) // → preserves the original effective window
```

## Scope

比對歸屬、建立綁定、變更狀態與能力的純決策。

## Laws

### BIND-01

只有同一歸屬與世代才匹配。首次啟用和恢復以決策時間開始，重送相同設定不得重設生效窗口。

## Authority

IAM Group Binding，ADR-0002 與 RG-06、RG-07。

## Invariants

保留未變更能力與原始證據。無變化時不產生寫入意圖。

## State Transitions

建立、停用、恢復、開啟及關閉個別能力。

## Edge Cases

包含舊版缺少世代、時間零與跨擁有者。

## Counterexamples

只比對 owner 會接受重建前的綁定。重送啟用會錯誤截斷已有效的窗口。

## Known Limitations

不涵蓋 Firestore 提交、離群證據與命令授權。

## Unresolved Design Decisions

移交前保留既有雙方均無世代的相容行為。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  activateGroupBinding,
  changeBinding,
  matchesBindingScope,
} from '../../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts'
import type {
  BindingChange,
  GroupBinding,
} from '../../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts'

const id = 'BIND-01'
const base: GroupBinding = {
  resource: { kind: 'Repository', id: 'r' },
  ownerId: 'o',
  incarnation: 'v',
  subject: 's',
  groupId: 'g',
  capturedAt: 1,
  activatedAt: 2,
  revision: 'rev',
  state: 'active',
  capabilities: { 'issue-closed': 0 },
}
const off: GroupBinding = { ...base, state: 'disabled' }
const enable: BindingChange = { action: 'set-state', enabled: true }
const disable: BindingChange = { action: 'set-state', enabled: false }
const add: BindingChange = { action: 'set-capability', enabled: true, capability: 'check-in-out' }
const remove: BindingChange = {
  action: 'set-capability',
  enabled: false,
  capability: 'issue-closed',
}
const histories = [
  { name: 'transfer', scope: { ownerId: 'other', incarnation: 'v' }, expected: false },
  { name: 'recreate', scope: { ownerId: 'o', incarnation: 'old' }, expected: false },
  { name: 'same', scope: { ownerId: 'o', incarnation: 'v' }, expected: true },
  { name: 'legacy', scope: { ownerId: 'o' }, expected: false },
  { name: 'both legacy', scope: { ownerId: 'o' }, legacy: true, expected: true },
  { name: 'bind', expected: base },
  { name: 'disable', before: base, change: disable, expected: off },
  { name: 'resume', before: off, change: enable, expected: { ...base, activatedAt: 9 } },
  { name: 'repeat enable', before: base, change: enable, expected: undefined },
  { name: 'repeat disable', before: off, change: disable, expected: undefined },
  {
    name: 'add',
    before: base,
    change: add,
    expected: { ...base, capabilities: { 'issue-closed': 0, 'check-in-out': 9 } },
  },
  { name: 'remove', before: base, change: remove, expected: { ...base, capabilities: {} } },
  {
    name: 'repeat add',
    before: base,
    change: { ...add, capability: 'issue-closed' } as BindingChange,
    expected: undefined,
  },
  {
    name: 'repeat remove',
    before: base,
    change: { ...remove, capability: 'check-in-out' } as BindingChange,
    expected: undefined,
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: 'Scope and eligibility windows must survive replay.',
    authority: 'IAM Group Binding',
    limits: 'Pure transitions only.',
  },
  owns: [
    'src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts#matchesBindingScope',
    'src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts#activateGroupBinding',
    'src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts#changeBinding',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => h.expected,
  driver(h, observe) {
    const { resource, ownerId, incarnation, groupId, subject, capabilities } = structuredClone(base)
    const actual = h.scope
      ? matchesBindingScope(h.legacy ? { ownerId } : base, h.scope)
      : h.change
        ? changeBinding(structuredClone(h.before), h.change, 9)
        : activateGroupBinding(
            { resource, ownerId, incarnation, groupId, subject, capabilities },
            1,
            2,
            'rev',
          )
    observe('result', actual)
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'accept previous generation',
      law: id,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'result', value: true }],
    },
    {
      name: 'replay resets window',
      law: id,
      history: { enumerated: 8 },
      corrupt: () => [{ checkpoint: 'result', value: { ...base, activatedAt: 9 } }],
    },
  ],
})
