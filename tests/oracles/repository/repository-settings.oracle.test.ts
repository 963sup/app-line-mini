/*
# 儲存庫變更政策

## Purpose

擁有者調整變更與衍生副本政策時，各入口須保留相同決策。

```ts
repositoryPatch({ ...changes, expectedVersion: 0 }) // → specified settings are updated, omitted settings retain their behavior
```

## Scope

版本化設定輸入與儲存庫狀態投影。

## Laws

### REPO-SETTINGS-01

省略沿用既有允許行為，明確停用只影響指定功能。更新必須附版本。

## Authority

scripts/operation/operation-openapi.tool.ts 的企業治理對照與儲存庫擁有者設定規則。

## Invariants

明確的 false 不能因轉換而消失。

## State Transitions

預設允許，停用，再啟用。

## Edge Cases

零版本與缺少版本。

## Counterexamples

忽略停用會在重新讀取時恢復允許。

## Known Limitations

交易拒絕與收據由命令測試驗證。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { repositoryPatch } from '../../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts'
import {
  featurePatch,
  repositoryFeatures,
} from '../../../src/contexts/collaboration/contracts/repository-projection.schema.ts'

const id = 'REPO-SETTINGS-01'
const keys = [
  'has_issues',
  'has_wiki',
  'has_projects',
  'has_discussions',
  'has_downloads',
  'has_pull_requests',
  'allow_merge_commit',
  'allow_update_branch',
  'allow_forking',
] as const
oracleProperty<string, unknown>({
  id,
  law: {
    statement: 'Versioned feature edits round trip independently.',
    authority: 'Repository owner settings and enterprise adaptations',
    limits: 'Wire policy only.',
  },
  owns: [
    'src/contexts/collaboration/domain/repository-features.policy.ts#repositoryFeatureEnabled',
    'src/contexts/collaboration/contracts/repository-features.schema.ts#featurePatch',
    'src/contexts/collaboration/contracts/repository-features.schema.ts#repositoryFeatures',
  ],
  histories: [...keys],
  label: (h) => h,
  model: (h) => [
    true,
    null,
    false,
    keys.map(() => true),
    ...[false, true].map((enabled) => [1, keys.map((k) => k !== h || enabled)]),
  ],
  driver(h, observe) {
    let rejected = false
    try {
      repositoryPatch({ [h]: false })
    } catch {
      rejected = true
    }
    try {
      const states = [false, true].map((enabled) => {
        const raw = { [h]: enabled }
        const patch = featurePatch(raw)
        try {
          const command = repositoryPatch({ ...raw, expectedVersion: 0 })
          if (command.action !== 'update-settings') return null
        } catch {
          return null
        }
        const row = repositoryFeatures(patch)
        return [Object.keys(patch ?? {}).length, keys.map((k) => row[k])]
      })
      observe('settings', [
        rejected,
        featurePatch({}) ?? null,
        repositoryFeatures().has_pages,
        keys.map((k) => repositoryFeatures()[k]),
        ...states,
      ])
    } catch (error) {
      observe('settings', { failure: String(error) })
    }
  },
  check: (_, trace, expected) =>
    differs('settings', id, trace, [{ checkpoint: 'settings', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'drops false',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        { checkpoint: 'settings', value: [true, keys.map(() => true), keys.map(() => true)] },
      ],
    },
  ],
})
