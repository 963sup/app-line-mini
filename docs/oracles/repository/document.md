# 文件版本與刪除

## Purpose

讓更新與刪除綁定觀察到的版本。

```ts
commitToBranch(state, 'main', oldHead, deletion, metadata) // → no commit with stale branch head
commitToBranch(state, 'main', head, deletion, metadata) // → prior revision remains readable
```

## Scope

同一文件在已授權分支上的連續寫入。

## Laws

### REPO-DOCUMENT-01

分支與指定文件版本都須相符，刪除後舊版內容仍可讀取。

### REPO-DOCUMENT-02

A pristine root admits the first commit only once. Existing branches preserve typed snapshots and unrelated heads.

## Authority

Repository 版本與歷史保留規則。

## Invariants

拒絕寫入不改變原快照。

## State Transitions

初次建立後刪除或拒絕。

## Edge Cases

分支已移動或文件已變更。

## Counterexamples

只驗證分支會接受錯誤的文件版本。

## Known Limitations

重送與授權由整合測試驗證。

## Unresolved Design Decisions

無。
