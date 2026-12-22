# 出版紀錄身份

## Purpose

共用不可變出版紀錄的公開身份與時間。

```ts
publicationIdentity(repository, { id, created_at }) // → same public identity across replays and owner transfer, update time equals creation for immutable rows
```

## Scope

已授權讀取及寫入的儲存庫出版紀錄。

## Laws

### REPO-PUBLICATION-IDENTITY-01

公開識別只取決於儲存庫及紀錄 ID，重送及移轉不改變身份。不同儲存庫隔離。不可變紀錄的更新時間等於建立時間。

## Authority

[Repository](../../domain/repository.model.md)

## Invariants

不可因讀取、重送或擁有者改變而產生新的識別或時間。

## State Transitions

建立後固定。

## Edge Cases

跨儲存庫重複請求 ID，識別包含分隔符號。

## Counterexamples

不同儲存庫使用相同請求 ID，公開識別不得相同。

## Known Limitations

授權及 HTTP 投影由整合測試驗證。

## Unresolved Design Decisions

無。
