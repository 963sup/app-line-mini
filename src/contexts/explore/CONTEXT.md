# Explore

支援子域「業務資源探索」。擁有瀏覽、搜尋與結果排序的語意。來源 Context 持有資源、標題及讀取資格。目前採同步查詢；持久索引、Topics、Collections 與 Trending 依下方規格評估。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

- 相鄰上下文：Account 提供成員與公開個人摘要，Repository 與 Project 提供當前可讀容器，IAM 評估存取。Explore 用例負責依範圍、關鍵字與上限製作結果。
- 本地詞義與例句見 [通用語言](language.md)。專案層的 docs/architecture/ 記錄子域與上下文關係。

| 用例與輸入               | 前置條件／身分來源             | 不變量及一致性邊界                    | 輸出、失敗、重送                   | 驗收測試                 |
| ------------------------ | ------------------------------ | ------------------------------------- | ---------------------------------- | ------------------------ |
| 瀏覽探索入口             | 由伺服器驗證身分               | Repository 依當前公開設定決定可見摘要 | 逐頁回傳公開摘要及來源連結         | 涵蓋撤回公開及錯誤身分   |
| 搜尋資源（查詢與 Scope） | 由伺服器取得可信身分與資源授權 | 依來源可見性與當下權限篩選            | 回傳符合條件且可讀的結果與衍生資訊 | 涵蓋全域與指定範圍、撤權 |

## 正式入口

- Explore（`/explore`）跨帳戶列出已明確公開的 Repository 摘要。來源每頁讀取當前公開設定，每頁二十筆，以穩定 Repository ID 接續。開啟來源時由 Repository 重新判定內容資格。[瀏覽用例](application/queries/browse/browse-resources.ts) · [來源授權驗收](tests/application/search/search-resources.test.ts)
- Search（`/search`）在單一入口搜尋本人與所屬組織的可讀資源、其他帳戶直接授權的 Repository 摘要，以及可查閱的公開個人資料。結果可按名稱符合程度或名稱排序，也可依資源類型篩選。已儲存搜尋僅保存條件，按登入帳戶分開存於目前瀏覽器，套用時重新查詢來源。輸入停頓後更新網址中的搜尋詞，搜尋按鈕可立即送出，Ctrl／⌘+K 可聚焦搜尋欄。其他資源挑選器維持送出後查詢。[搜尋用例](application/queries/search/search-resources.ts) · [來源授權驗收](tests/application/search/search-resources.test.ts)

### 各來源的搜尋結果

儲存庫、專案及組織各自按不分大小寫的包含關係比對，依名稱及穩定 ID 排序，各取五十筆。Profile 依 Account 的公開查詢取回。[領域實作](domain/discovery/matching.ts) · [相關構件](application/queries/search/search-resources.ts) · [交易與驗收](ports.md)

## 待開發探索入口的驗收條件

依 GitHub 的產品模型，Repository 決定自己的 Topics 指派，Explore 組合公開可發現的主題、策展集合及期間排名。Collections 需要具名策展者與選錄責任，Trending 需要可驗證的公開期間活動。Search 依查詢者當前來源權限查詢及比對。

### Topics（主題）

- **MUST** 主題頁透過 Explore 查詢，呈現屬於所選主題且操作者可存取的儲存庫。
- **MUST** 跨儲存庫的主題與庫內 Issue 的標籤各自維護。主題詳細頁依穩定的主題識別定位。

[GitHub Topics](https://github.com/topics)

### Collections（精選集合）

- **MUST** 精選集合有明確的策展主題。各項目以來源資源類型與穩定 ID 定位，資料由來源領域提供。
- **MUST** 集合頁透過 Explore 公開介面取得資料，來源資源的異動由所屬領域處理。

[GitHub Collections](https://github.com/collections)

### Trending（熱門）

- **MUST** 熱門視圖呈現 Explore 查詢的排序結果，並標示統計期間。排序規則由 Explore 用例維護。
- **MUST** 採用期間新增星數時，透過 Repository 的公開契約取得指定期間的星標資料。在資料可用前，畫面須如實呈現資料狀態。

[GitHub Trending](https://github.com/trending)

## 搜尋規則

跨域及指定 Scope 的查詢先按來源可見性與當前 IAM 授權篩選，再提供建議、結果、摘要與計數。若實作持久索引，每筆來源類型與穩定 ID 對應一筆有效紀錄，去重重送；舊版本無法覆寫新版本或刪除標記。索引落後期間仍以當前權限過濾。以同一選集在授權與撤權後分別驗證結果與計數。

**模組決策。** 保留無寫入根的查詢 Context；`domain/discovery` 維護標題比對、排序及最佳符合分級。新增來源或長期索引前，須依下方生效條件評估實際需求與來源覆蓋。

**能力與事實邊界。** 讓觀看者在當前有權的來源中找到目標。搜尋與瀏覽共用標題語意，由各來源決定可揭露範圍；本域只負責比對、排序及有界結果。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

## 擴展與生效條件

新增公開探索來源、Topics、Collections、Trending 或長期索引前，須核定可主動發現範圍、指派者／策展者、活動窗口與可驗證來源。索引只可定位候選；揭露仍按查詢者的當前來源資格。先證明即時查詢的實際限制及撤權後不洩露，再評估持久化。
