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

明確的 false 不能因轉換而消失。合併標題、摘要與提案資格必須保留設定，未指定時沿用原提案標題與空摘要。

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
import * as v from 'valibot'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { publicationMessage } from '../../../src/contexts/collaboration/domain/repository-features.policy.ts'

const id = 'REPO-SETTINGS-01'
const rules = [
  [{}, 'PR_TITLE', 'BLANK', 'all', 'Budget'],
  [
    {
      merge_commit_title: 'MERGE_MESSAGE',
      merge_commit_message: 'PR_TITLE',
      pull_request_creation_policy: 'collaborators_only',
    },
    'MERGE_MESSAGE',
    'PR_TITLE',
    'collaborators_only',
    'Merge #7\n\nBudget',
  ],
  [
    {
      merge_commit_title: 'PR_TITLE',
      merge_commit_message: 'PR_BODY',
      pull_request_creation_policy: 'all',
    },
    'PR_TITLE',
    'PR_BODY',
    'all',
    'Budget\n\nApproved',
  ],
] as const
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
    'src/contexts/collaboration/contracts/repository-features.schema.ts#featureFields',
    'src/contexts/collaboration/contracts/repository-features.schema.ts#repositoryFeatureInput',
    'src/contexts/collaboration/contracts/repository-features.schema.ts#repositoryFeatureFields',

    'src/contexts/collaboration/domain/repository-features.policy.ts#repositoryFeatureEnabled',
    'src/contexts/collaboration/domain/repository-features.policy.ts#publicationMessage',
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
    rules.map(([, title, body, policy, message]) => [title, body, policy, message]),
    ...[false, true].map((enabled) => [1, keys.map((k) => k !== h || enabled)]),
  ],
  async driver(h, observe) {
    try {
      const { featurePatch, repositoryFeatureFields, repositoryFeatureInput, repositoryFeatures } =
        await import('../../../src/contexts/collaboration/contracts/repository-features.schema.ts')
      const { repositoryPatch } =
        await import('../../../src/contexts/collaboration/contracts/repository-manage-repository.contract.ts')
      let rejected = false
      try {
        repositoryPatch({ [h]: false })
      } catch {
        rejected = true
      }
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
        rules.map(([fields]) => {
          const features = featurePatch(v.parse(v.strictObject(repositoryFeatureInput), fields))
          const row = v.parse(v.strictObject(repositoryFeatureFields), repositoryFeatures(features))
          return [
            row.merge_commit_title,
            row.merge_commit_message,
            row.pull_request_creation_policy,
            publicationMessage(features, { number: 7, title: 'Budget', body: 'Approved' }),
          ]
        }),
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
