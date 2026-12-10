# Explore 通用語言

SearchHit 由 kind 與來源 ID 定位，庫與專案結果另帶 ownerId。瀏覽以選定 Owner 為起點。全域搜尋涵蓋可列的 Owner 和其他帳戶直接授權的 Repository 摘要。Saved Search 是裝置端的查詢條件。

| 詞彙     | 本 Context 的可觀察語意                                              |
| -------- | -------------------------------------------------------------------- |
| 探索     | 在目前帳戶直接瀏覽可存取的 Repository 與 Project。                   |
| 搜尋     | 依文字比對可存取的 Repository 名稱、Project 標題及帳戶名稱。         |
| 搜尋範圍 | 省略 Owner 時跨工作區查詢，指定 Owner 時僅查該工作區。               |
| 結果     | 包含來源類型、顯示名稱及可重返來源的定位。相同文字可以對應不同來源。 |
| 可見性   | 來源用當前 Actor 的權限篩選。查詢或點擊搜尋結果本身不取得額外權限。  |

讀取實作見[瀏覽](application/queries/browse/browse-resources.ts)與[搜尋](application/queries/search/search-resources.ts)，撤權反例見[來源權限測試](tests/application/search/search-resources.test.ts)。索引、選集與排名屬於後續探索設計。

各來源的搜尋結果的實作語意及來源規則見[業務模組](domain/discovery/matching.ts)與[章程](CONTEXT.md)。

**結果標題**是各來源提供的可顯示文字；同名只影響排序。結果定位需保留來源種類與 ID，不能依標題合併不同 Owner 的資源。

**搜尋結果（Search Hit）**是按當前權限取得的來源摘要，保留來源識別。**瀏覽預覽（Browse Preview）**是同一 Owner 下分來源限量的清單；排序使用共同標題語意，預覽與搜尋各有呈現上限。
