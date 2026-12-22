/*
# 議題分類版本

## Purpose

標籤與里程碑在同一次授權寫入中取代。

```ts
changeIssue(issue, staleVersion, { action: 'classify', ...fields }) // → rejected
changeIssue(issue, issue.version, { action: 'classify', ...fields }) // → one version increment, assignee and close reason preserved
```

## Scope

單一已解析的議題，工作狀態版次。

## Laws

### REPO-ISSUE-CLASSIFY-01

只有當前版次能接受明確的分類變更。一次變更推進一次版次，保留受派者及結案原因。

## Authority

[Repository](../../domain/repository.model.md)

## Invariants

清空分類與未提供欄位有別。不得以分類命令重新開啟議題。

## State Transitions

接受明確的空標籤陣列或空里程碑。過期、未來及無法遞增的版本拒絕。

## Edge Cases

空命令、已結案、整數上限。

## Counterexamples

工作版本為二，請求版本為一時，不得覆寫其他人的分類。

## Known Limitations

分類名稱解析、交易回滾與授權由整合測試驗證。

## Unresolved Design Decisions

無。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeIssue } from '../../../src/contexts/collaboration/domain/repository-issue.aggregate.ts'

const id = 'REPO-ISSUE-CLASSIFY-01'
const histories = [
  { version: 2, expected: 2, fields: { labels: [] }, after: 3 },
  { version: 2, expected: 2, fields: { milestone: null }, after: 3 },
  { version: 2, expected: 2, fields: { labels: ['Ops'], milestone: 1 }, after: 3 },
  { version: 2, expected: 1, fields: { labels: [] }, after: null },
  { version: 2, expected: 3, fields: { milestone: 1 }, after: null },
  { version: 2, expected: 2, fields: {}, after: null },
  {
    version: Number.MAX_SAFE_INTEGER,
    expected: Number.MAX_SAFE_INTEGER,
    fields: { milestone: null },
    after: null,
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'A classification change advances the observed work version once and preserves closure and assignment.',
    authority: 'Issue work state',
    limits: 'Resolved target with authorized inputs.',
  },
  owns: ['src/contexts/collaboration/domain/repository-issue.aggregate.ts#changeIssue'],
  histories,
  label: (h) => JSON.stringify(h),
  model: (h) =>
    h.after === null ? null : { version: h.after, assigneeId: 'alice', closeReason: 'completed' },
  driver(h, observe) {
    observe(
      'classification',
      changeIssue(
        { version: h.version, assigneeId: 'alice', closeReason: 'completed' },
        h.expected,
        { action: 'classify', ...h.fields },
      ) ?? null,
    )
  },
  check: (_, trace, expected) =>
    differs('classification', id, trace, [{ checkpoint: 'classification', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'stale assignment accepted',
      law: id,
      history: { enumerated: 3 },
      corrupt: () => [
        {
          checkpoint: 'classification',
          value: { version: 3, assigneeId: 'alice', closeReason: 'completed' },
        },
      ],
    },
  ],
})
