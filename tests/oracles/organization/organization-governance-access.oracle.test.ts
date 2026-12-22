/*
# 治理帳戶身分與揭露

## Purpose

同版的另一帳戶或類別錯置的名冊不得提供管理權或公開名稱。

```ts
canManageAccount('u', target, mismatchedAccount) // → false
publicAccountTitle(target, publicAccountWithoutName) // → account identifier
```

## Scope

組織與企業快照。管理資格與公開標題是獨立決策。

## Laws

### ORG-ACCOUNT-01

治理僅接受目標識別、類別均相符的當前在籍直接擁有者。額外限制只能否決。

### ORG-ACCOUNT-02

僅相符且明確公開的帳戶可提供修剪後的名稱，無名稱時使用該帳戶識別。

## Authority

[組織與企業治理](../../../docs/domain/organization.model.md#domain-account-cases)及[公開摘要](../../../docs/domain/organization.model.md#domain-username-cases)。

## Invariants

公開不能授權管理，管理不能將私人標題公開。判定不改寫事實。

## State Transitions

由直接管理轉為撤銷，公開改為不公開，保留識別但更換快照類別。

## Edge Cases

無帳戶、異帳戶、類別矛盾、空白名稱、缺少公開旗標及失效直接指派。

## Counterexamples

錯置來源可管理，私有標題仍可讀取。

## Known Limitations

不涵蓋輸入契約、提交版本、子資源、交易與網址解析。

## Unresolved Design Decisions

此範圍無待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  canManageAccount,
  publicAccountTitle,
} from '../../../src/contexts/governance/domain/organization-account-governance-access.policy.ts'
import type { GovernedAccount } from '../../../src/contexts/governance/domain/organization-account-governed-account.entity.ts'

const manage = 'ORG-ACCOUNT-01'
const summary = 'ORG-ACCOUNT-02'
const org = 'organization:a'
const enterprise = 'enterprise:b'
const owner = { version: 7, members: ['u', 'v'], directOwners: ['u'] }
const a = { ...owner, id: org, kind: 'Organization' as const }
const b = {
  ...owner,
  id: enterprise,
  kind: 'Enterprise' as const,
  visible: true,
  name: '  North  ',
}
type Access = [
  label: string,
  target: string,
  current: GovernedAccount | undefined,
  veto: boolean | undefined,
  expected: boolean,
]
const management: Array<Access> = [
  ['kind mismatch', org, { ...b, id: org }, undefined, false],
  ['missing', org, undefined, undefined, false],
  ['foreign', org, { ...a, id: 'organization:c' }, undefined, false],
  ['private owner', org, a, undefined, true],
  ['enterprise owner', enterprise, b, false, true],
  ['owner veto', enterprise, b, true, false],
  ['member', org, { ...a, directOwners: ['v'] }, false, false],
  ['revoked', enterprise, { ...b, members: ['v'] }, false, false],
]
oracleProperty<Access, unknown>({
  id: manage,
  law: {
    statement: '只有同一治理帳戶的在籍直接擁有者，且未受限制，方可管理。',
    authority: 'docs/domain/organization.model.md#domain-account-cases',
    limits: '只判定管理資格。',
  },
  owns: [
    'src/contexts/governance/domain/organization-account-governance-access.policy.ts#canManageAccount',
  ],
  histories: management,
  label: (h) => h[0],
  model: ([, , state, , expected]) => [expected, state],
  driver([, target, state, veto], observe) {
    const copy = structuredClone(state)
    let result: unknown
    try {
      result = canManageAccount('u', target, copy, veto === undefined ? undefined : () => !veto)
    } catch {
      result = 'unexpected exception'
    }
    observe('manage', [result, copy])
  },
  check: (_, trace, expected) =>
    differs('manage', manage, trace, [{ checkpoint: 'manage', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong kind authorized',
      law: manage,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'manage', value: [true, management[0][2]] }],
    },
  ],
})

type Title = [
  label: string,
  target: string,
  current: GovernedAccount | undefined,
  expected: string | undefined,
]
const titles: Array<Title> = [
  ['private', enterprise, { ...b, visible: false }, undefined],
  ['not declared', org, { ...a, name: 'hidden' }, undefined],
  ['unavailable', enterprise, undefined, undefined],
  ['different enterprise', 'enterprise:c', b, undefined],
  ['kind mismatch', org, { ...b, id: org }, undefined],
  ['trimmed', enterprise, b, 'North'],
  ['no name', org, { ...a, visible: true }, org],
  ['blank', org, { ...a, name: '   ', visible: true }, org],
]
oracleProperty<Title, unknown>({
  id: summary,
  law: {
    statement: '同一帳戶明示公開才可提供標題，名稱為空時以識別替代。',
    authority: 'docs/domain/organization.model.md#domain-username-cases',
    limits: '不包括儲存庫或網址反查。',
  },
  owns: [
    'src/contexts/governance/domain/organization-account-governance-access.policy.ts#publicAccountTitle',
  ],
  histories: titles,
  label: (h) => h[0],
  model: ([, , state, expected]) => [expected, state],
  driver([, target, state], observe) {
    const copy = structuredClone(state)
    let result: unknown
    try {
      result = publicAccountTitle(target, copy)
    } catch {
      result = 'unexpected exception'
    }
    observe('title', [result, copy])
  },
  check: (_, trace, expected) =>
    differs('title', summary, trace, [{ checkpoint: 'title', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'private name disclosed',
      law: summary,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'title', value: ['North', titles[0][2]] }],
    },
  ],
})
