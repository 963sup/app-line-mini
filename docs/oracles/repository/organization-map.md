# 組織地圖可見範圍

## Purpose

防止受限地點透過地圖、距離或群聚數量洩漏。

```ts
organizationMapRow('org', member, access, archivedRow) // → no location disclosure
organizationMapRow('org', member, readerAccess, row) // → no manager-only additional locations
```

## Scope

以同一交易取得的成員、角色與儲存庫事實建立地圖列。

## Laws

### ORG-MAP-01

目前的同組織成員必須有完整讀權才能看未封存的地點。附加地點只向維護者提供。

## Authority

Repository 的目錄揭露規則及組織地圖契約。

## Invariants

拒絕時不產生資料列。通過時只回傳顯示與測距需要的欄位。

## State Transitions

移轉、封存、降權或退出後重新投影。

## Edge Cases

只有摘要權、缺少地址、無圍欄和舊版座標地址。

## Counterexamples

只有直接讀權的外部協作者不能據此取得組織地圖。

## Known Limitations

不驗證外部地圖圖磚與裝置繪圖。

## Unresolved Design Decisions

暫不提供跨組織位置聚合。
