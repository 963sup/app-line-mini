# 儲存庫清單排序

## Purpose

在授權範圍內先排序再分頁。

```ts
orderedPulls(rows, { sort: 'updated', direction: 'desc' }, now) // → most recently updated first
orderedPulls(rows, { sort: 'long-running', direction: 'desc' }, now) // → only old open requests with recent activity
orderedForks(rows, 'stargazers') // → same ordering as watchers
communityPage(rows, publicNames, { per_page: 1 }) // → filters unavailable public names before pagination
```

## Scope

變更申請、衍生副本與已授權社群名單的公開排序。

## Laws

### REPO-ORDER-01

活動與留言數分開排序。長期申請限超過一個月且最近一個月仍有活動的開放申請。收藏別名順序一致。

### REPO-COMMUNITY-01

社群名單先排除無可見公開名稱的項目，再分頁。僅明確要求匿名貢獻時得保留筆數，且不得包含識別。

### REPO-FORK-PAGE-01

先依授權結果排序，排除缺少地址或名稱不符的分支儲存庫，才計算分頁。地址查詢失敗時不得傳回部分結果。

## Authority

[Pull requests](https://docs.github.com/en/rest/pulls/pulls) 與 [Forks](https://docs.github.com/en/rest/repos/forks)。

## Invariants

排序不改寫輸入。

## State Transitions

新留言改變熱門與活動順序。

## Edge Cases

月底、關閉與無活動的申請。

## Counterexamples

只依建立時間排序會漏掉最近更新的舊申請。

## Known Limitations

權限由來源交易驗證。

## Unresolved Design Decisions

以 UTC 曆月截斷月底。
