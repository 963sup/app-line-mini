# Explore 操作、契約與驗收

Browse 從[來源清單 Port](application/ports/out/resource/lists.ts)組合兩個資源查詢，Search 使用[多來源查詢 Port](application/ports/out/search/search-resources.ts)。Bootstrap 綁定 Account、Repository 與 Project 的讀取服務。重送重新查詢來源。Browse 和 Search 的必要來源失敗時整次查詢失敗。全域清單可保留同頁已授權的結果，標示來源不可用及續讀位置。這些查詢均不建立索引或事件。候選排行所需期間資料及撤權處理見[章程](CONTEXT.md)。

| 能力與用例   | 操作者、資源、授權及狀態效果                                                         | 模型／用例、入口或 Port                                                                                                                        | Adapter／組裝與驗收                                                                                                                                        |
| ------------ | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 瀏覽可讀容器 | 登入者指定 Owner，在授權清單內分別排序 Repository 與 Project，最多各十二筆。         | [browse-resources](application/queries/browse/browse-resources.ts) · [契約](contracts/operations/browse/browse-resources.contract.ts)          | [接線](../../bootstrap/operations/explore/browse/browse-resources.server.ts) · [驗收](../../../tests/browser/workspace-navigation.spec.ts)                 |
| 關鍵字搜尋   | Session UID 必須符合 subject，Scope 限定可查來源，每次重新解析有效讀權及有界結果。   | [search-resources](application/queries/search/search-resources.ts) · [契約](contracts/operations/search/search-resources.contract.ts)          | [接線](../../bootstrap/operations/explore/search/search-resources.server.ts) · [驗收](tests/application/search/search-resources.test.ts)                   |
| 全域資源清單 | Session UID 必須符合 subject。指定 Owner 時只讀該 Owner 的來源，翻頁時重新查核讀權。 | [list-global-resources](application/queries/all/list-global-resources.ts) · [契約](contracts/operations/all/list-global-resources.contract.ts) | [接線](../../bootstrap/operations/explore/all/list-global-resources.server.ts) · [游標與來源失敗驗收](tests/application/all/list-global-resources.test.ts) |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**排序與資格驗收。** 全域搜尋向 Repository 查詢其他帳戶直接授權的摘要，指定 Scope 時由該 Owner 的來源清單查同一份資格。驗證外部協作者與僅具摘要資格者取得可見名稱，同一摘要只出現一次，撤掉 Grant 後兩種查詢都立即排除。[搜尋用例](application/queries/search/search-resources.ts) · [反例](tests/application/search/search-resources.test.ts)

**模組接線。** [搜尋](application/ports/out/search/search-resources.ts)與[瀏覽](application/ports/out/resource/lists.ts)使用各自的來源 Port，帶入實際觀看者，再套用同域 [Discovery](domain/discovery/title.ts) 的標題規則。查詢結果不登記來源授權。
