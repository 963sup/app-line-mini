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

### REPO-ISSUE-EDIT-01

Content revisions track actual edits independently of work state and moderator authority.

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
