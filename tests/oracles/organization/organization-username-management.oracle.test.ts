/*
# 名稱管理的主體與即時資格

## Purpose

管理頁讀取與名稱異動共用 managedUsername。管理者能取回現名及版本，別名可見性不足以取得管理權。

```ts
managedUsername(actor, target, store, limit) // → no write when the actor is no longer a direct owner or the additional restriction denies
```

## Scope

每次查詢、申領或重試在當次來源快照核對主體與目標。觀察資格服務交付的名稱狀態及未獲准的帳戶讀取。

## Laws

### ORG-NAME-01

個人名稱限仍存在的本人管理。組織名稱限仍存在且同時在直接名冊與直接擁有者名單的主體管理。額外限制只能縮小資格。

### ORG-INITIAL-ADDRESS-01

Initial child names normalize whitespace and bind the exact generation.

## Authority

[組織名冊與名稱保留](../../../docs/domain/organization.model.md#model) 與 [網址管理條件](../../../docs/domain/organization.model.md#domain-username-cases)。

## Invariants

管理查詢只交付當前目標的狀態。別人的個人帳戶、已刪除的主體及失效的直接指派不得暴露管理資料。

## State Transitions

比較名冊撤權、主體消失與額外限縮前後的快照。受理未命名帳戶的首次申領。

## Edge Cases

同名冊但未受指派、僅殘留指派、遺失來源、個人名稱未設定。

## Counterexamples

公開可讀誤當可管理。寬鬆回呼復活撤銷的權力。

## Known Limitations

以記憶體帳戶埠提供快照，名稱競爭、重播收據與交易提交須另驗。

## Unresolved Design Decisions

本範圍無待決政策。
*/
import * as addresses from '../../../src/contexts/governance/domain/organization-username-address.vo.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { managedUsername } from '../../../src/contexts/governance/application/organization-username.service.ts'
import type { UsernameStore } from '../../../src/contexts/governance/ports/outbound/organization-username-store.out-port.ts'

const id = 'ORG-NAME-01'
const actor = 'mei'
const self = { kind: 'User', id: actor } as const
const org = {
  kind: 'Organization',
  id: 'organization:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
} as const
const assigned = { name: 'workshop', version: 4 }
const vacant = { name: null, version: 0 }
const owner = { members: [actor], directOwners: [actor] }
type History = {
  name: string
  target: typeof self | typeof org | { kind: 'User'; id: string }
  deleted?: boolean
  missing?: boolean
  roster?: typeof owner
  restriction?: boolean
  expected?: typeof assigned | typeof vacant
}

// Expected results come from the authority table, independent of the resolver.
const histories: Array<History> = [
  { name: 'owner', target: org, roster: owner, expected: assigned },
  { name: 'removed member', target: org, roster: { ...owner, members: [] }, restriction: true },
  {
    name: 'member without assignment',
    target: org,
    roster: { ...owner, directOwners: [] },
    restriction: true,
  },
  { name: 'deleted actor', target: org, roster: owner, deleted: true },
  { name: 'missing organization', target: org, missing: true },
  { name: 'unavailable roster', target: org },
  { name: 'narrower veto', target: org, roster: owner, restriction: false },
  { name: 'confirmed owner', target: org, roster: owner, restriction: true, expected: assigned },
  { name: 'self', target: self, expected: vacant },
  { name: 'deleted self', target: self, deleted: true },
  { name: 'other user', target: { kind: 'User', id: 'other' } },
]

oracleProperty<History, unknown>({
  id,
  law: {
    statement: '個人名稱限本人，組織名稱限存續且有效的直接擁有者。外加政策只可限縮。',
    authority: 'docs/domain/organization.model.md#model',
    limits: '管理快照，未驗證持久化。',
  },
  owns: ['src/contexts/governance/application/organization-username.service.ts#managedUsername'],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, false],
  async driver(h, observe) {
    let foreignRead = false
    const fail = (): never => {
      throw new Error('unexpected access outside account snapshots')
    }
    const store: UsernameStore = {
      account(target) {
        if (target.kind === 'User') {
          if (target.id !== actor) foreignRead = true
          return Promise.resolve(h.deleted ? undefined : { current: vacant })
        }
        if (target.id !== org.id || h.deleted) foreignRead = true
        return Promise.resolve(h.missing ? undefined : { current: assigned, ownership: h.roster })
      },
      binding: fail,
      receipt: fail,
      reserve: fail,
      update: fail,
      record: fail,
    }
    let result: unknown
    try {
      const limit = h.restriction
      result = await managedUsername(
        actor,
        h.target,
        store,
        limit === undefined ? undefined : () => limit,
      )
    } catch (error) {
      result = { error: error instanceof Error ? error.name : 'unknown' }
    }
    observe('management', [result, foreignRead])
  },
  check: (_, trace, expected) =>
    differs('management', id, trace, [{ checkpoint: 'management', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'lost current name',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'management', value: [undefined, false] }],
    },
    {
      name: 'revoked assignment restored',
      law: id,
      history: { enumerated: 1 },
      corrupt: () => [{ checkpoint: 'management', value: [assigned, false] }],
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'ORG-INITIAL-ADDRESS-01',
  law: {
    statement: 'Initial child names normalize whitespace and bind the exact generation.',
    authority: 'organization-username-address.vo public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: [
    'src/contexts/governance/domain/organization-username-address.vo.ts#initialAddress',
    'src/contexts/governance/domain/organization-username-address.vo.ts#slugTarget',
  ],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    {
      name: 'my-team',
      key: '["Organization","o","Team","my-team"]',
      target: { kind: 'Team', id: '["Organization","o","Team","t","g"]' },
    },
    undefined,
  ],
  driver(_history, observe) {
    const api = addresses

    const scope = { owner: { kind: 'Organization', id: 'o' }, collection: 'Team' } as const
    const binding = { id: 't', generation: 'g' }
    observe('matrix', [
      api.initialAddress(scope, binding, ' My  Team '),
      api.initialAddress(scope, binding, 'a/b'),
    ])
  },
  check: (_, trace, expected) =>
    differs('matrix', 'ORG-INITIAL-ADDRESS-01', trace, [
      { checkpoint: 'matrix', value: expected },
    ]) ?? pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'ORG-INITIAL-ADDRESS-01',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})
