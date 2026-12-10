# TanStack

先從問題的入口和資料所有者選套件，再從[鎖檔](../../pnpm-lock.yaml)核對各套件及其 core 依賴。Router、Start、DB、Query 和 Form 各有版本，查文件或套件技能時以實際匯入端的解析結果為準。

## 專案可用的套件

以下依根目錄的直接依賴整理。套件版本各自演進，查詢目前安裝版本可執行 `pnpm list --depth 0`。[套件宣告](../../package.json) · [解析版本](../../pnpm-lock.yaml)

### 已接入應用程式

| 能力    | 直接套件或匯入入口                           | 專案用法                                                                         |
| ------- | -------------------------------------------- | -------------------------------------------------------------------------------- |
| Router  | `@tanstack/react-router`                     | 路由參數、搜尋條件、深連結與返回歷史。Issues 的視圖、搜尋字串與狀態由 URL 保存。 |
| Start   | `@tanstack/react-start`                      | 使用 Server Functions 或 Server Routes 接入用例，並在伺服器驗證身分與資源權限。  |
| Query   | `@tanstack/react-query`                      | 查詢、異動、快取及失效。快取鍵依使用者和資源範圍設計。                           |
| DB      | `@tanstack/react-db`                         | 以集合與 Live Query 驅動畫面；儲存庫目錄已有範例。                               |
| Form    | `@tanstack/react-form`                       | 管理草稿、欄位驗證與送出。Issue 新增與留言將寫入交給現有 mutation。              |
| Table   | `@tanstack/react-table`                      | 管理清單列、穩定 ID 與展開狀態，可自訂桌面或手機呈現。                           |
| Virtual | `@tanstack/react-virtual`                    | 管理可視列範圍與動態列高。Issues 超過 60 筆時啟用，也能切換完整清單。            |
| Charts  | `@tanstack/charts`、`@tanstack/charts/react` | Pulse 按需載入圖表，將同一組每日關閉次數用於長條圖與文字清單。                   |

[路由入口](../../src/router.tsx) · [即時目錄](../../src/app/features/repository/repository/repository-directory.tsx) · [Issues 表單與清單](../../src/app/features/repository/issue/repository-issues.tsx) · [Pulse 圖表](../../src/app/features/repository/pulse/pulse-chart.tsx)

### 已安裝，可依需求接入

| 能力      | 直接套件或匯入入口                                 | 適用情境與採用條件                                                                                                             |
| --------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Ranger    | `@tanstack/react-ranger`                           | 自訂連續數值或雙端範圍滑桿。0.0.5 宣告的 React peer 範圍到 18；本庫使用 React 19，正式採用前需驗證拖曳、鍵盤操作與受控值更新。 |
| Pacer     | `@tanstack/react-pacer`                            | 對連續輸入做 debounce、對高頻操作做 throttle，或將多次操作合批。使用者提交、取消與切換資源時應有明確行為。                     |
| Markdown  | `@tanstack/markdown`、`@tanstack/markdown/react`   | 解析並呈現 Markdown 文件，例如 Wiki 或議題預覽。接入使用者內容時需明確限制可用連結與嵌入內容。                                 |
| Hotkeys   | `@tanstack/react-hotkeys`                          | 為既有操作增加鍵盤捷徑，例如聚焦搜尋。限定作用範圍並核對輸入欄位、對話框及組字中的行為。                                       |
| Highlight | `@tanstack/highlight`、`@tanstack/highlight/react` | 對具有已知語言的程式片段做語法上色，也可透過 `@tanstack/highlight/markdown` 接入 Markdown。語言與佈景依需要載入。              |

### 開發工具

| 直接套件                                                                                 | 用途                                                                     |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `@tanstack/cli`                                                                          | TanStack 專案工具，使用 `pnpm exec tanstack --help` 查看本版支援的命令。 |
| `@tanstack/router-cli`                                                                   | 檔案式路由的 CLI；日常路由樹生成沿用專案既有的 Vite 接線。               |
| `@tanstack/intent`                                                                       | 依已安裝版本尋找與載入技能，步驟見下節。                                 |
| `@tanstack/devtools-vite`、`@tanstack/react-devtools`、`@tanstack/react-router-devtools` | Vite 開發整合、React 工具面板與路由檢查。開發模式的載入方式見專案入口。  |

[Vite 設定](../../vite.config.ts) · [開發工具面板](../../src/app/layouts/devtools/tanstack-devtools.tsx)

### 框架已帶入的工具

套件是否可由專案直接匯入、框架是否已經使用它，以及 Intent 是否允許載入其技能，是三件獨立的事。應用程式或建置設定需要直接 import 某個套件時，才把它列為對應的直接依賴。只需要閱讀其技能時，使用現有 Intent 來源即可。

| 工具                              | 現行入口                                                      | 何時需要直接使用                                                                                                               |
| --------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `@tanstack/router-plugin`         | Vite 載入 `tanstackStart()`，Start 已接上路由外掛。           | 獨立的 Router 應用需要自行註冊 Vite 外掛時。排查現有路由生成問題時，先看 Start 設定與路由來源，避免同一棵路由樹重複生成。      |
| `@tanstack/virtual-file-routes`   | Router Generator 已引入，Mini App 目前使用檔案式路由。        | 希望在設定檔中組合路由子樹，或使 URL 結構獨立於實體目錄時。清單捲動請使用 React Virtual。                                      |
| `@tanstack/devtools-event-client` | Devtools 已帶入事件客戶端；本庫開發面板目前呈現 Router 狀態。 | 確定要由應用程式發送事件給自訂面板時。例如要觀察異動成功與查詢失效的先後，可傳送操作名稱、階段及關聯識別，避開表單本文與憑證。 |
| `@tanstack/hotkeys`               | React Hotkeys 已帶入核心。                                    | React 元件從 React adapter 使用快捷鍵；框架以外的模組需要直接管理快捷鍵註冊時，再評估核心入口。                                |

[Vite 建置入口](../../vite.config.ts) · [目前的 Devtools 面板](../../src/app/layouts/devtools/tanstack-devtools.tsx)

## Intent

1. 在儲存庫根目錄執行 `pnpm exec intent list`，找出與工作範圍相符的已安裝技能。
2. 用 `pnpm exec intent load <package>#<skill>` 載入最具體的技能。例如 Server Functions 用 `pnpm exec intent load @tanstack/start-client-core#start-core/server-functions`，外部 HTTP 用 `@tanstack/start-client-core#start-core/server-routes`。
3. 核對技能的版本資訊、實際安裝套件的匯出及專案入口。調整依賴後可跑 `pnpm exec intent install --map --dry-run` 預覽技能對照。Intent 缺失時記錄缺少的依賴。

### 實際技能載入與證據

涉及 TanStack API、路由、資料路徑、快取、表單或建置接線的實作 MUST 先查清冊並載入最具體的相符技能；同一任務已取得且版本未變的技能可沿用。無相符技能時核對鎖定套件、型別及官方文件。SessionStart Hook 注入清冊、執行 list 或記錄 load 命令都不等同成功讀取適用技能；以實際載入內容及版本為準。Hook 不可用時直接使用 Intent CLI，不另建強制框架。純文案或與 TanStack 行為無關的變更不需額外載入。交付只記錄與決策有關的技能 ID、必要查證及阻礙，不要求逐步工具流水帳。

### 按工作找技能

`package.json` 的 `intent.skills` 列的是允許的套件來源。一個來源可以提供多個技能。目前 18 個來源提供 73 個技能。升級後以 `pnpm exec intent list --json` 的 `skills[].use` 為準，可在需要時列出完整清單與用途。[來源設定](../../package.json)

| 開發問題                              | 可載入的 skill ID                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| 返回後遺失搜尋條件、篩選無法分享      | `@tanstack/router-core#router-core/search-params`                                        |
| 路由預載與畫面各發出一次查詢          | `@tanstack/react-router#compositions/router-query`                                       |
| 集合有更新但清單沒有更新              | `@tanstack/react-db#react-db`、`@tanstack/db#db-core/live-queries`                       |
| Pulse 在手機尺寸出現軸線或標籤異常    | `@tanstack/charts#design-responsive-charts`、`@tanstack/charts#debug-and-verify-charts`  |
| Wiki 預覽要支援 Markdown 與程式碼區塊 | `@tanstack/markdown#react-rendering`、`@tanstack/highlight#integrate-markdown-pipelines` |
| 增加頁內快捷鍵或自訂除錯面板          | `@tanstack/react-hotkeys#react-hotkeys`、`@tanstack/devtools#devtools-plugin-panel`      |

若清單沒有對應技能，先看鎖定版本的套件匯出與型別，再查相同主版本的官方文件。例如本庫是 Table v8，應使用 v8 的列模型與展開 API。可用專案內的 CLI 尋找文件，不需要全域安裝。[Table v8 官方指南](https://tanstack.com/table/v8/docs/guide/introduction)

```sh
pnpm exec tanstack libraries --json
pnpm exec tanstack search-docs "server functions" --library start --json
```

調整套件後，先確認來源與實際使用的版本，再編輯 `intent.skills`。用 `pnpm exec intent list --json` 核對可用 ID，再載入一項受影響的技能驗證。需要檢視完整對照表時使用 `pnpm exec intent install --map --dry-run`。根層指引保留查找與載入命令，讓根層到子目錄的專案指引能共用 Codex 預設的 32 KiB 額度。套件安裝狀態以鎖檔為準，技能可見性以 Intent 清單為準。

## TanStack Source MCP

遇到 Router、Start 或其他 TanStack 套件的版本差異，或需要確認上游實作時，使用 `tanstack-source`。先依 [Intent](#intent) 載入相關技能，再從 [鎖檔](../../pnpm-lock.yaml) 取得實際版本。MCP 端點由 [專案設定](../../.codex/config.toml) 提供。

1. 以 MCP 服務當前的 `tools/list` 確認可用工具與欄位。查詢帶入套件名、實際版本和公開 API，例如查 `@tanstack/react-start` 的 `createServerFn` 中介層如何執行。
2. 核對回傳的來源路徑及版本或提交。若結果未標明版本，再用該版套件的型別宣告或上游發布標籤查證。
3. 回查本庫的呼叫位置，依下節選擇適用的型別檢查或流程驗收。

## 從需求走到驗收

**Issues 的搜尋、展開與編輯。** 能被書籤保存的條件交給 Router；依登入者挑選哪些議題、如何計數與排序，交給可獨立測試的視圖查詢；Table 接收其結果，以穩定 Issue ID 管理列。Virtual 僅縮小掛載到 DOM 的範圍。新增與留言由 Form 保存草稿，Query mutation 負責送出、重試後的快取更新。驗收時從已篩選的清單進入詳情再返回，並用長清單驗證捲動、展開與完整清單模式。[視圖查詢](../../src/contexts/repository/application/queries/issue/select-issue-view.ts) · [資料入口](../../src/app/features/repository/issue/issue-queries.ts) · [瀏覽器驗收](../../tests/browser/repository-issues.spec.ts)

**Pulse 的期間切換與圖表。** 使用者選的天數由路由傳入查詢，伺服器驗證讀取權並依 UTC 統計；Charts 直接呈現回傳的每日資料。若圖上的數字有疑問，先比對伺服器結果與同一日期的文字值，再查比例尺。用同一筆 Issue 的多次關閉事件驗證「次數」與「不同 Issue 數」，切換 7／30 天並重整可驗證路由與快取範圍。[Pulse 入口](../../src/routes/functions/repository/pulse/read-pulse.functions.ts) · [圖表](../../src/app/features/repository/pulse/pulse-chart.tsx) · [統計測試](../../src/contexts/repository/tests/integration/pulse/read-pulse.test.ts)

**新功能需要讀資料時。** 先找資料擁有者與既有讀取契約。需要持續反映 Firestore 異動時，沿現有集合與 Live Query 接入；按資源或期間取得快照時，沿既有 Query key 與查詢入口接入。若要新增伺服器操作，再依消費端選 Start RPC 或 HTTP。驗收包含切換身分、授權撤銷與讀取失敗，避免顯示上一個資源範圍的資料。[即時目錄範例](../../src/app/features/repository/repository/repository-directory.tsx) · [Operation 開發指南](operations.md)

### 在專案根目錄驗證

以下命令依變更範圍獨立選用。Issues 瀏覽器測試會啟動 SPA 預覽；首次執行或建置產物已過期時，先執行 `pnpm build`。同次驗收已有最新 SPA 產物即可直接使用。[Playwright 設定](../../playwright.config.ts)

```sh
node --test src/contexts/repository/tests/application/issue/select-issue-view.test.ts
pnpm firebase:exec "node --test src/contexts/repository/tests/integration/pulse/read-pulse.test.ts"
pnpm firebase:exec "pnpm exec playwright test tests/browser/repository-issues.spec.ts"
```

變更路由、延遲載入或新增客戶端套件時，再執行 `pnpm typecheck`、`pnpm check:architecture`、`pnpm build` 與 `pnpm check:bundle`。Bundle 檢查讀取建置產物，應在建置完成後執行。

## 接線規格

- URL、搜尋參數與頁面載入查 Router。路由來源在 `src/routes/`，路由樹由 Vite 外掛產生。需要應用內用例呼叫時查 Start Server Functions，對外 HTTP 契約查 Server Routes。沿中介層、入站 Adapter 與用例核對 Session、輸入及資源授權。
- 即時畫面沿 Firestore Snapshot、DB 集合、Live Query 追查。核對集合識別、首次載入及訂閱釋放時機。非訂閱查詢沿 Query 的 key、資料提供者和更新失效條件追查。登入、換帳戶或撤權時驗證舊資料無法跨出原查詢範圍。
- 欄位狀態與驗證查 Form，送出後從用例契約和實際資料來源核對結果。每個查詢範圍共用一條資料路徑，依[應用指引](../../src/app/README.md#mini-app-帳戶與查詢)及來源 Context 追查更新。
- 從正式路由或伺服器入口驗收，涵蓋直接開啟、重新載入、拒絕及適用的失敗恢復。路由、資料載入或序列化邊界變更後檢查正式建置與客戶端 Bundle。

[Intent 與套件設定](../../package.json) · [Vite 接線](../../vite.config.ts) · [App 指引](../../src/app/README.md) · [TanStack Intent](https://github.com/TanStack/intent) · [Router 與 Start 官方儲存庫](https://github.com/TanStack/router) · [DB](https://github.com/TanStack/db) · [Query](https://github.com/TanStack/query) · [Form](https://github.com/TanStack/form)
