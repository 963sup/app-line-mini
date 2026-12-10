# Explore 領域模型

## 可讀來源與投影

搜尋與瀏覽沒有可異動的聚合根或本域持久實體。[SearchScope、SearchSources](application/ports/out/search/search-resources.ts)描述查詢值與取得來源的介面。[matching](domain/search/matching.ts)與[標題排序](domain/resource/title.ts)是純規則。[結果排序](domain/search/sort.ts)的最佳符合依完全相同、前綴、其他匹配分級，同分以標題及識別排序。結果中的 ID 和標題取自本次有權查閱的來源，使用者開啟目標時仍依目標自己的讀權。

瀏覽在選定 Owner 下按來源分別取前十二筆。搜尋可指定 Owner，省略時合併本人、所屬組織、其他帳戶直接授權的 Repository 摘要，以及符合條件的公開 Profile。已由帳戶清單涵蓋的 Repository 只收錄一次。組織、庫、專案分別匹配，跨 Owner 保留各類前五十筆。不同來源的讀取沒有全域快照或原子提交，重查反映當前資料。已儲存搜尋只保存條件。現行讀取沒有 Domain Event、寫入收據或索引重建程序。[搜尋](application/queries/search/search-resources.ts) · [瀏覽](application/queries/browse/browse-resources.ts)

若有核准的索引需求，須先決定來源版本、撤權後的揭露阻擋與重建邊界；其餘選集及期間排名的採用條件見[章程](CONTEXT.md)。

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

**查詢模組。** resource 提供 TitledResource 的最小值形狀與 compareByTitle，search 使用它來比對與排序。建議歸為同域的「搜尋結果」規則，保留查詢 Port 對各來源的授權與上限。沒有 Resource 實體、共用來源聚合或需同時提交的來源寫入。若刪去 Explore 的結果，Repository、Project 與 Account 的狀態都不受影響。
