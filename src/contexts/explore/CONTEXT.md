# explore

- 目的：讓使用者透過搜尋、主題或選集發現可存取的資源。
- 邊界：Explore 管理搜尋、索引、瀏覽入口與選集。
- 目前範圍：工作區 Explore 以關鍵字搜尋授權後的 Repository 與 Project。結果直接讀取來源，不額外保存索引。[功能契約](../../../docs/features/explore.search-resources.md)
- 相鄰上下文：來源 Context 提供資源事實，IAM 評估存取。
- 本地詞義與例句見 [通用語言](language.md)。專案層的 docs/architecture/ 記錄子域與上下文關係。

| 用例與輸入 | 前置條件／身分來源 | 不變量及一致性邊界 | 輸出、失敗、重送 | 驗收測試 |
|---|---|---|---|---|
| 瀏覽探索入口 | 由伺服器取得可信身分與資源授權 | 依目前權限篩選候選項目 | 回傳可讀容器及來源連結 | 涵蓋不同身分及撤權 |
| 搜尋資源（查詢與 Scope） | 由伺服器取得可信身分與資源授權 | 依來源可見性與當下權限篩選 | 回傳符合條件且可讀的結果與衍生資訊 | 涵蓋全域與指定範圍、撤權 |

## 正式入口

首頁 Explore 支援全域及工作區範圍。伺服器向 Repository 與 Project 的公開查詢取得允許顯示的名稱及定位，結果回到來源容器。Topic、Collection 與排名仍屬後續能力。[用例驗收](tests/application/search-resources.test.ts) · [瀏覽器](../../../tests/browser/workspace-navigation.spec.ts)
