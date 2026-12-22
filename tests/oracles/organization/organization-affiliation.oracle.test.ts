/*
# 企業歸附與團隊連結世代

## Purpose

重建歸附不得恢復先前的團隊授權。

```ts
changeEnterpriseAffiliation(current, enterprise, foreignTeams, intent) // → rejects links belonging to another enterprise
affiliationChange(current, patch) // → retained links preserve their generations
```

## Scope

組織歸附、解離、連結與解除連結的決策及提交世代。

## Laws

### IAM-AFF-01

建立或解除歸附時清空連結。只有所屬企業的團隊可以連結。保留中的連結沿用原世代，新增連結使用下一個組織版本。

## Authority

[組織模型](../../../docs/domain/organization.model.md#model)

## Invariants

拒絕時沒有補丁。單一連結異動不推進歸附世代。

## State Transitions

以獨立快照驗證解離、重新歸附、連結、解除及再連結。

## Edge Cases

歷史殘留連結、其他企業、錯誤團隊來源、重複連結及不存在的連結。

## Counterexamples

校準使重新歸附保留舊團隊。

## Known Limitations

以固定版本驗證純判定。雙方權限與並行提交另驗。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { changeEnterpriseAffiliation } from '../../../src/contexts/governance/domain/organization-structure-affiliation.policy.ts'
import { affiliationChange } from '../../../src/contexts/governance/contracts/organization-persistence.api.ts'

const e = 'enterprise:e',
  x = 'enterprise:x',
  t = e + '/t',
  u = e + '/u'
const law = 'IAM-AFF-01'
const attach = { action: 'affiliate', enterpriseId: e } as const
const detach = { action: 'detach', enterpriseId: e } as const
const link = { action: 'link', teamId: t } as const
const unlink = { action: 'unlink', teamId: t } as const
type Intent = Parameters<typeof changeEnterpriseAffiliation>[3]
// Current enterprise, current links, intent, expected result and optional team source.
const matrix: Record<
  string,
  [string | null, Array<string> | undefined, Intent, unknown, string?, string?]
> = {
  mismatch: [null, [], { ...attach, enterpriseId: x }, 'invalid'],
  attach: [null, [t, u], attach, [e, 8, [], {}]],
  detach: [e, [t, u], detach, [null, 8, [], {}]],
  link: [e, [u], link, [e, 2, [u, t], { [u]: 3, [t]: 8 }]],
  unlink: [e, [t, u], unlink, [e, 2, [u], { [u]: 3 }]],
  relink: [e, [], link, [e, 2, [t], { [t]: 8 }]],
  duplicate: [e, [t], link, 'conflict'],
  taken: [e, [], attach, 'conflict'],
  other: [x, [], detach, 'not-found'],
  unrelated: [x, [], link, 'invalid'],
  foreign: [e, [], link, 'invalid', t, x],
  missing: [e, [], link, 'invalid', u],
  absent: [e, [u], unlink, 'not-found'],
  empty: [e, undefined, link, [e, 2, [t], { [t]: 8 }]],
  wrongUnlink: [x, [t], unlink, 'not-found'],
}
const cases = Object.keys(matrix)
function run(k: string) {
  const [enterpriseId, linkedTeams, intent, , id = t, ownerAccountId = e] = matrix[k]
  const current = {
    version: 7,
    enterpriseId,
    enterpriseAffiliationVersion: 2,
    linkedTeams,
    teamLinkVersions: { [t]: 1, [u]: 3 },
  }
  const result = changeEnterpriseAffiliation(current, e, [{ id, ownerAccountId }], intent)
  if (result.status !== 'ok') return result.status
  const after = { ...current, ...result.patch, ...affiliationChange(current, result.patch) }
  return [
    after.enterpriseId,
    after.enterpriseAffiliationVersion,
    after.linkedTeams,
    after.teamLinkVersions,
  ]
}
oracleProperty<Array<string>, unknown>({
  id: law,
  law: {
    statement: '重建歸附清空連結，只有新連結取得新世代。',
    authority: 'docs/domain/organization.model.md#model',
    limits: '純判定與世代。',
  },
  owns: [
    'src/contexts/governance/domain/organization-structure-affiliation.policy.ts#affiliationChange',
    'src/contexts/governance/domain/organization-structure-affiliation.policy.ts#changeEnterpriseAffiliation',
  ],
  histories: {
    arbitrary: fc.array(fc.constantFrom(...cases), { minLength: 1, maxLength: 16 }),
    fixedSeeds: [42],
    runs: 40,
    fixed: [
      { name: '全部來源', history: [...cases] },
      { name: '重建', history: ['detach', 'attach', 'link', 'unlink', 'relink'] },
    ],
  },
  model: (h) => h.map((k) => matrix[k][3]),
  driver(h, observe) {
    try {
      observe('result', h.map(run))
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    }
  },
  check: (_, trace, value) =>
    differs('result', law, trace, [{ checkpoint: 'result', value }]) ?? pass,
  calibrations: [
    {
      name: '舊團隊復活',
      law,
      history: { fixed: '重建' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as Array<unknown>
        value[1] = [e, 8, [t], { [t]: 1 }]
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
