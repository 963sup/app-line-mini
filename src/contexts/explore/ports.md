# Explore 操作、契約與驗收

Browse 從[來源清單 Port](application/ports/out/resource/lists.ts)組合兩個資源查詢，Search 使用[多來源查詢 Port](application/ports/out/search/search-resources.ts)。Bootstrap 綁定 Account、Repository 與 Project 的讀取服務。重送只重新查詢；任一必要來源失敗時，用例不提交部份結果、不建立索引或事件。候選排行所需期間資料及撤權處理見[章程](CONTEXT.md)。

| 能力與用例   | 操作者、資源、授權及狀態效果                                                       | 模型／用例、入口或 Port                                                                                                               | Adapter／組裝與驗收                                                                                                                        |
| ------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 瀏覽可讀容器 | 登入者指定 Owner，在授權清單內分別排序 Repository 與 Project，最多各十二筆。       | [browse-resources](application/queries/browse/browse-resources.ts) · [契約](contracts/operations/browse/browse-resources.contract.ts) | [接線](../../bootstrap/operations/explore/browse/browse-resources.server.ts) · [驗收](../../../tests/browser/workspace-navigation.spec.ts) |
| 關鍵字搜尋   | Session UID 必須符合 subject，Scope 限定可查來源，每次重新解析有效讀權及有界結果。 | [search-resources](application/queries/search/search-resources.ts) · [契約](contracts/operations/search/search-resources.contract.ts) | [接線](../../bootstrap/operations/explore/search/search-resources.server.ts) · [驗收](tests/application/search/search-resources.test.ts)   |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**排序驗收。** 以同名、不同來源 ID 的兩筆可讀資源查詢，確認二者可分別導航；撤去其中一筆的讀權後重查，確認排序與數量只反映當前可見資料。[搜尋用例](application/queries/search/search-resources.ts) · [反例](tests/application/search/search-resources.test.ts)
