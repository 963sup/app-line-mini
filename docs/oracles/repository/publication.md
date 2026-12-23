# 儲存庫公開範圍

## Purpose

擁有者調整公開範圍時，獨立驗證公開版本，避免舊命令覆蓋目前狀態。

```ts
changeRepositoryPublication(current, { visible: true, version: staleVersion }) // → no stale publication
changeRepositoryPublication(archived, { visible: false, version }) // → withdrawal remains eligible
```

## Scope

已授權的單一儲存庫。REST 與 RPC 使用相同決策。

## Laws

### REPO-PUBLICATION-01

只允許依現行公開版本寫入。緊鄰的相同結果可重送。封存後只能收回公開。

### REPO-TRANSFER-01

Transfers reset access and visibility, fence stale receipts and advance each revision exactly once.

## Authority

[Repository](../../domain/repository.model.md)

## Invariants

一般設定版本不能取代公開版本。

## State Transitions

初始版本為零。成功寫入遞增一次，重送不變。

## Edge Cases

封存、過期、未來版本與整數上限。

## Counterexamples

公開版本為 2，請求版本為 0，即使結果相同也拒絕。

## Known Limitations

驗證交易內決策。帳戶權限與讀回結果由整合測試驗證。

## Unresolved Design Decisions

內部可見性依企業資格判定，不能以公開旗標表示。
