# 儲存庫共用編號

## Purpose

讓同一儲存庫內的 Issue 與 Pull Request 可使用同一種短引用。

```ts
nextWorkNumber(0, []) // → first positive number
parseWorkReference('0') // → rejected
repositoryLocator(owner, repository, transferredRepository) // → rejects old owner
repositoryPaths(owner, name) // → same encoded owner and name in web and API paths
```

## Scope

已取得建立權限的單次交易，包含舊版獨立配號的 Pull Request。

分類讀寫須核對解析地址與當下歸屬。

## Laws

### REPO-NUMBER-01

新編號須大於所有既有編號，並取符合條件的最小正安全整數。拒絕無效計數。

### REPO-REFERENCE-01

短引用限正整數。跨儲存庫引用應保留完整擁有者與名稱，拒絕缺漏的路徑及不安全的編號。

### REPO-LOCATOR-01

擁有者與儲存庫識別必須共同指向目前資源。移轉後，舊擁有者不得取得新的分類讀寫範圍。

### REPO-PATH-01

同一公開名稱的網頁與 API 路徑須共用相同的兩個編碼區段，保留大小寫，拒絕區段外溢。

## Authority

[GitHub references](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/autolinked-references-and-urls)

## Invariants

同一交易中的編號、內容與收據共同提交。重送沿用原始收據。

## State Transitions

任一類型建立成功都會推進相同儲存庫的計數器。

## Edge Cases

空集合、非連續編號、舊資料重號、安全整數上限。

## Counterexamples

已有 Issue 1 且無 PR 時，以 PR 數量加一會重複使用 1。

## Known Limitations

定位與配號決策由獨立輸入驗證。競爭寫入及收據由交易測試驗證。

## Unresolved Design Decisions

歷史重號保留原始類型與編號，無類型的歧義引用拒絕解析。
