# Feature Contract：搜尋公開個人帳戶與可讀取的 Repository、Project

[功能契約規則](../architecture/context-rules.md#功能契約規則)

- 狀態：已實作
- 用例：[用例](../../src/contexts/explore/application/queries/search-resources.ts)
- 自動測試：[測試](../../src/contexts/explore/tests/application/search-resources.test.ts)
- LINE Console／真機：待驗或不適用

## 操作規則

- **MUST** Repository 與 Project 各自篩出目前可讀的容器，按關鍵字字面比對名稱，每種來源最多回傳 50 筆。Explore 維護查詢結果，來源維護名稱、授權與定位。

## 操作決策

| 決策 | 操作定義 |
|---|---|
| 操作與所有者 | explore.search-resources 跨來源搜尋容器。 |
| 操作者與身分 | 使用者從 Explore 表單送出，Session 提供可信 Actor。 |
| 資源與授權 | 來源 Repository 依成員、基礎權與團隊授權篩選；來源 Project 依個人或有效組織成員資格篩選。 |
| 操作入口 | 登入網站或 MINI App 後進入 Explore。 |
| 能力與政策 | 不需 LINE 專用操作。 |
| 輸入與驗證 | term 為 1 至 128 字的關鍵字；選擇工作區時限定 ownerId 的容器；個人帳戶按公開顯示名稱參與全域搜尋，重新開啟可用 URL 重建查詢。 |
| 狀態與完成條件 | 唯讀查詢，將各來源依現行權限產生的結果合併。 |
| 結果與受眾 | 每筆只回傳可讀容器的類型、標題及穩定位置。 |
| LINE 呈現 | 網站表單，無 LINE 呈現模板。 |
| 訊息與動作 | 無訊息派送。 |
| Webhook 接收 | 無 Webhook 入口。 |
| 意圖與並行 | 重送重新評估來源權限。查詢不修改來源。 |
| 投遞重試 | 無外部派送。 |
| 失敗處理 | 身分不符拒絕；無可見符合項目時回傳空清單；技術失敗可重試。 |
| 路由與 Adapter | [Server Function](../../src/contexts/explore/adapters/in/search-resources.functions.ts) 解析輸入及驗證 Session。 |
| LINE 入口 | 網站與 MINI App 可進入 Explore。 |
| 實作與測試 | [UI](../../src/contexts/explore/ui/search-resources.tsx) 與[來源接線](../../src/contexts/explore/adapters/out/firestore-search.server.ts)。 |

## 可觀察的驗收條件

| 情境 | 動作 | 預期結果、可見受眾與副作用 | 測試或真機驗證位置 |
|---|---|---|---|
| 有搜尋結果 | 查詢、重載後點選結果 | URL 保留查詢，開啟正確資源 | [瀏覽器](../../tests/browser/workspace-navigation.spec.ts) |
| 先撤庫權，再撤組織成員 | 重送同一查詢 | 先隱藏來源庫，再隱藏組織專案 | 頁首測試 |

<!-- decision:start -->
### 已選能力

| 決策 | 機器契約 |
|---|---|
| 操作 | explore.search-resources · query |
| 正式入口 | 啟用 |
| 身分與授權 | line-user · 來源容器的名稱與定位 · 當前 Session 對來源 Repository 或 Project 有讀取權 |
| API 與頁面 | POST Server Function |
| 聊天入口 | 無 |
| 重用 adapter | src/contexts/explore/adapters/out/firestore-search.server.ts |
| Rich Menu | 無 |
| 受眾與降級 | actor · 重新登入或調整搜尋條件 |

[機器契約](./explore.search-resources.json)
<!-- decision:end -->
