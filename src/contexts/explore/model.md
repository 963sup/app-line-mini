# Explore 領域模型

全域檢視沿用[來源關係矩陣](../domain-map.md#resource-relationship)與[Core 契約所有權](../../core/README.md#全域資源契約所有權)。Explore 的命中模型只表達查詢輸出，來源讀取契約決定可揭露的欄位。持久索引的生命週期與啟用條件見[全域資源計畫](../../../docs/design/global-resource-views.md#投影與可靠投遞)。

## 可讀來源與投影

搜尋與瀏覽沒有可異動的聚合根或本域持久實體。[SearchScope、SearchSources](application/ports/out/search/search-resources.ts)描述查詢值與取得來源的介面。[matching](domain/discovery/matching.ts)與[標題排序](domain/discovery/title.ts)是純規則。[結果排序](domain/discovery/sort.ts)的最佳符合依完全相同、前綴、其他匹配分級，同分以標題及識別排序。結果中的 ID 和標題取自本次有權查閱的來源，使用者開啟目標時仍依目標自己的讀權。

瀏覽跨帳戶讀取已公開的 Repository 摘要，每頁二十筆，依來源識別接續。搜尋可指定 Owner，省略時合併本人、所屬組織、其他帳戶直接授權的 Repository 摘要，以及符合條件的公開 Profile。已由帳戶清單涵蓋的 Repository 只收錄一次。組織、庫、專案分別匹配，跨 Owner 保留各類前五十筆。不同來源的讀取沒有全域快照或原子提交，重查反映當前資料。已儲存搜尋只保存條件。現行讀取沒有 Domain Event、寫入收據或索引重建程序。[搜尋](application/queries/search/search-resources.ts) · [瀏覽](application/queries/browse/browse-resources.ts)

若有核准的索引需求，須先決定來源版本、撤權後的揭露阻擋與重建邊界；其餘選集及期間排名的採用條件見[章程](CONTEXT.md)。

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

**查詢模組。** discovery 提供 TitledResource 的最小值形狀與 compareByTitle。搜尋比對與排序採同一模組的規則，各查詢 Port 按需要取得有權來源。沒有 Resource 實體、共用來源聚合或需同時提交的來源寫入。若刪去 Explore 的結果，Repository、Project 與 Account 的狀態都不受影響。

**業務規則。** [資源探索模組](domain/discovery/title.ts)共用標題比較；匹配與最終結果排序各保留原口徑。來源擁有持久實體；搜尋命中依當前 Actor 讀權取得，瀏覽目錄依 Repository 當前的公開設定取得。
