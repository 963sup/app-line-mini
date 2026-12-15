# TanStack

先從問題的入口和資料所有者選套件，再從[鎖檔](../../pnpm-lock.yaml)核對各套件及其 core 依賴。Router、Start、DB、Query 和 Form 各有版本，查文件或套件技能時以實際匯入端的解析結果為準。

## 專案可用的套件

以下依根目錄的直接依賴整理。套件版本各自演進，查詢目前安裝版本可執行 `pnpm list --depth 0`。[套件宣告](../../package.json)

### 已接入應用程式

| 能力    | 直接套件或匯入入口                           | 專案用法                                                                         |
| ------- | -------------------------------------------- | -------------------------------------------------------------------------------- |
| Router  | `@tanstack/react-router`                     | 路由參數、搜尋條件、深連結與返回歷史。Issues 的視圖、搜尋字串與狀態由 URL 保存。 |
| Start   | `@tanstack/react-start`                      | 使用 Server Functions 或 Server Routes 接入用例，並在伺服器驗證身分與資源權限。  |
| Query   | `@tanstack/react-query`                      | 查詢、異動、快取及失效。快取鍵依使用者和資源範圍設計。                           |
| DB      | `@tanstack/react-db`                         | 以集合與 Live Query 驅動畫面；儲存庫目錄已有範例。                               |
| Form    | `@tanstack/react-form`                       | 管理草稿、欄位驗證與送出。Issue 新增與留言將寫入交給現有 mutation。              |
| Table   | `@tanstack/react-table`                      | 管理清單列、穩定 ID 與衍生列模型，可自訂桌面或手機呈現。                           |
| Virtual | `@tanstack/react-virtual`                    | 管理可視列範圍與動態列高。Issues 超過 60 筆時啟用，也能切換完整清單。            |
| Charts  | `@tanstack/charts` | Repository Insights 按需載入共用圖表，圖表和資料表使用同一組來源。 |

[路由入口](../../src/router.tsx) · [即時目錄](../../src/app/features/repository/repository/repository-directory.tsx) · [Issues 清單](../../src/app/features/repository/issue/repository-issues.tsx) · [Issue 草稿](../../src/app/features/repository/issue/issue-create-form.tsx) · [Pulse 圖表](../../src/app/features/repository/pulse/pulse-chart.tsx)

### 搜尋、Wiki 與圖表

| 套件 | 現行用途 |
| --- | --- |
| Pacer | [資源搜尋](../../src/app/widgets/resource-search/search-resources.tsx)以 300 ms debounce 更新即時搜尋網址。直接提交、網址外部更新及輸入法組字開始時取消排定的搜尋；Query 維護請求取消。 |
| Hotkeys | Mini App 標頭以 `createHotkeyChordHandler` 處理 Mod+K；即時搜尋表單以 `useFormatForAria` 公開 `aria-keyshortcuts`。 |
| Markdown 與 Highlight | [Wiki](../../src/app/features/repository/wiki/repository-wiki.tsx)按需呈現 Markdown，只接受 HTTP／HTTPS 連結，禁用 HTML，限制語法高亮到 JS、TS、JSON、Shell。保留純文字載入狀態。 |
| Charts | Repository Insights 圖表與資料表共用來源集合；Pulse 顯示天數使用原生 range，提交週次使用原生 select。 |

### 開發工具

| 直接套件                                                                                 | 用途                                                                     |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `@tanstack/cli`                                                                          | TanStack 專案工具，使用 `pnpm exec tanstack --help` 查看本版支援的命令。 |
| `@tanstack/router-cli`                                                                   | 檔案式路由的 CLI；日常路由樹生成沿用專案既有的 Vite 接線。               |
| `@tanstack/intent`                                                                       | 依已安裝版本尋找與載入技能，步驟見下節。                                 |
| `@tanstack/devtools-vite`、`@tanstack/react-devtools`、`@tanstack/react-router-devtools`、`@tanstack/react-query-devtools` | Vite 開發整合、React 工具面板、路由與快取檢查。開發模式的載入方式見專案入口。  |

[Vite 設定](../../vite.config.ts) · [開發工具面板](../../src/app/layouts/document/tanstack-devtools.tsx)

### 框架已帶入的工具

套件是否可由專案直接匯入、框架是否已經使用它，以及 Intent 是否允許載入其技能，是三件獨立的事。應用程式或建置設定需要直接 import 某個套件時，才把它列為對應的直接依賴。只需要閱讀其技能時，使用現有 Intent 來源即可。

| 工具                              | 現行入口                                                      | 何時需要直接使用                                                                                                               |
| --------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `@tanstack/router-plugin`         | Vite 載入 `tanstackStart()`，Start 已接上路由外掛。           | 獨立的 Router 應用需要自行註冊 Vite 外掛時。排查現有路由生成問題時，先看 Start 設定與路由來源，避免同一棵路由樹重複生成。      |
| `@tanstack/virtual-file-routes`   | Router Generator 使用 Virtual File Routes 掛載具名 Page／Layout 與 HTTP Directory Routes。        | 希望在設定檔中組合路由子樹，或使 URL 結構獨立於實體目錄時。清單捲動請使用 React Virtual。                                      |
| `@tanstack/devtools-event-client` | Devtools 已帶入事件客戶端；本庫 Router 與 Query 皆使用各自的原生面板。 | 確定要由應用程式發送事件給自訂面板時。例如要觀察異動成功與查詢失效的先後，可傳送操作名稱、階段及關聯識別，避開表單本文與憑證。 |
| `@tanstack/hotkeys`               | React Hotkeys 已帶入核心。                                    | React 元件從 React adapter 使用快捷鍵；框架以外的模組需要直接管理快捷鍵註冊時，再評估核心入口。                                |

[Vite 建置入口](../../vite.config.ts) · [Router Devtools](../../src/app/layouts/document/tanstack-devtools.tsx) · [Query Devtools](../../src/app/layouts/mini-app/mini-app-shell.tsx)

## Intent

1. 在儲存庫根目錄執行 `pnpm exec intent list`，找出與工作範圍相符的已安裝技能。
2. 用 `pnpm exec intent load <package>#<skill>` 載入最具體的技能。例如 Server Functions 用 `pnpm exec intent load @tanstack/start-client-core#start-core/server-functions`，外部 HTTP 用 `@tanstack/start-client-core#start-core/server-routes`。
3. 核對技能的版本資訊、實際安裝套件的匯出及專案入口。調整依賴後可跑 `pnpm exec intent install --map --dry-run` 預覽技能對照。Intent 缺失時記錄缺少的依賴。

### 實際技能載入與證據

調整陌生 API、跨層接線或處理版本差異時，載入相符的鎖定套件技能。已掌握的局部操作可直接查型別與呼叫端；套件升版後重新核對。Intent 清冊只供發現，技能內容由 CLI 按需讀取。

### 按工作找技能

`package.json` 的 `intent.skills` 列的是允許的套件來源。一個來源可以提供多個技能。以 `pnpm exec intent list --json` 的 `skills[].use` 為準，可在需要時列出完整清單與用途。[來源設定](../../package.json)

| 開發問題                              | 可載入的 skill ID                                                                        |
| ------------------------------------- | ---------------------------------------------------------------------------------------- |
| 返回後遺失搜尋條件、篩選無法分享      | `@tanstack/router-core#router-core/search-params`                                        |
| 路由預載與畫面各發出一次查詢          | `@tanstack/react-router#compositions/router-query`                                       |
| 集合有更新但清單沒有更新              | `@tanstack/react-db#react-db`、`@tanstack/db#db-core/live-queries`                       |
| Pulse 在手機尺寸出現軸線或標籤異常    | 檢查 TanStack Charts 的響應式 SVG、刻度間距及同一資料表的 UTC 日期。  |
| Wiki 預覽要支援 Markdown 與程式碼區塊 | `@tanstack/markdown#react-rendering`、`@tanstack/highlight#integrate-markdown-pipelines` |
| 增加頁內快捷鍵或自訂除錯面板          | `@tanstack/react-hotkeys#react-hotkeys`、`@tanstack/devtools#devtools-plugin-panel`      |

若清單沒有對應技能，先看鎖定版本的套件匯出與型別，再查相同主版本的官方文件。例如本庫是 Table v8，應使用 v8 的列模型與展開 API。可用專案內的 CLI 尋找文件，不需要全域安裝。[Table v8 官方指南](https://tanstack.com/table/v8/docs/guide/introduction)

```sh
pnpm exec tanstack libraries --json
pnpm exec tanstack search-docs "server functions" --library start --json
```

調整套件後，先確認來源與實際使用的版本，再編輯 `intent.skills`。用 `pnpm exec intent list --json` 核對可用 ID，再載入一項受影響的技能驗證。需要檢視完整對照表時使用 `pnpm exec intent install --map --dry-run`。套件安裝狀態以鎖檔為準，技能可見性以 Intent 清單為準。

## TanStack Source MCP

遇到 Router、Start 或其他 TanStack 套件的版本差異，或需要確認上游實作時，使用 `tanstack-source`。按需查 [Intent](#intent)，從 [鎖檔](../../pnpm-lock.yaml) 取得實際版本。MCP 端點由 [專案設定](../../.codex/config.toml) 提供。

1. 以 MCP 服務當前的 `tools/list` 確認可用工具與欄位。查詢帶入套件名、實際版本和公開 API，例如查 `@tanstack/react-start` 的 `createServerFn` 中介層如何執行。
2. 核對回傳的來源路徑及版本或提交。若結果沒有版本或目前會話需要登入，先用鎖定套件的 src、匯出及型別查證，再用 TanStack CLI 或相符的發布標籤補足。
3. 回查本庫的呼叫位置，依下節選擇適用的型別檢查或流程驗收。

## 原生資料流與生命週期

| 範圍             | 現行組合與取捨                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Router × Query   | Repository／Project 的公開摘要 Loader 直接呼叫具名 GET Server Function 並轉送 abort signal，供訪客或無私有詳情時顯示。公開摘要由 Router 持有。登入後的專案明細由 Project Layout 取得，當前側欄訂閱同一 Query key。側欄與 Owner Projects 一律共用 `summaryOnly` 清單投影；未展開不讀 Items、Views 或 Repository Links，展開非當前專案才讀單筆明細，收合後釋放觀察者。清單摘要與單筆明細各用符合用途的投影。                              |
| 私有 Query       | QueryClient 由已驗證使用者的工作區建立。維持 `gcTime: 0` 與預設 `staleTime: 0`，以活躍查詢共享、來源失效與重新讀取為主。私有 Loader 預載需要有已建立的身分、可安全重用的 QueryClient 及同一 Query options 才能採用。                                                                                                                                                                                                                    |
| 存取訊號         | 個人存取變更訊號隨 Actor 訂閱，選定組織或企業的訊號獨立裝卸。同一個人明示選取與預設選取使用相同 key。只處理伺服器確認的訊號，[撤權時重設相關查詢](../../src/app/workflows/account-selection/update-account-resource-queries.ts)，存取訊號也會讓同一身分先前被拒的監聽重新驗權。資源側欄的 Repository Directory 先提供共用資料，Sidebar 互動由具名 Feature 入口延遲載入。                                                                |
| 變更訊號 × Query | [共用監聽](../../src/app/features/repository/live/registry.ts)依 QueryClient、身分、頻道與來源 ID 分組。不同來源在同一批次通知相同 Query key 時，只重讀一次仍有觀察者的查詢。最後一位讀者離開即停止監聽。                                                                                                                                                                                                                               |
| Firebase × DB    | Firebase Rules 與來源集合仍掌握資料。個人 Repository 清單、成就及 Issue 模板使用 Snapshot → DB Collection → Live Query。三種能力皆以 Session QueryClient 依 subject 與具名能力共用 Collection 身分，多個讀者各自使用 Live Query；Query 僅保存 Collection 身分而非業務資料。Collection 由實際訂閱者啟動，最後一位離開後依既有 `gcTime: 0` 釋放；未掛載的功能不建立來源。組織 Repository 與 Project 仍用具名 RPC 取得當下授權的查詢結果。 |
| Start            | HTTP 與 RPC 各自處理信任邊界，再呼叫同一業務用例。Operation 沿用 `private, no-store` middleware 與具名公開契約。新 schema 可直接交給 Standard Schema validator；遷移既有的 `v.parse` 時先比對拒絕、轉換、轉輸錯誤和工作階段語意。                                                                                                                                                                                                       |
| Form × Valibot   | Project View 由 Form 使用公開 `viewFields` 做 Standard Schema 草稿驗證；提交原始欄位，由伺服器契約正規化。Issue 建立表單承擔草稿與重送識別，輸入只更新表單範圍。                                                                                                                                                                                                                                                                        |
| Table × Virtual  | Issue 視圖查詢已產生順序與計數，清單用 Issue ID 管理展開，交給獨立的 Virtual 渲染構件。捲動與量測只更新列，展開高度的 ResizeObserver 在動畫影格處理。Project 已儲存視圖確實需要 Table 的過濾及排序列模型，依設定內容保留穩定輸入；按最終 Row ID 保留量測。兩處都保留完整清單模式。                                                                                                                                                      |

開啟 `TANSTACK_DEVTOOLS=1` 的本機 Vite 開發環境可同時觀察 Router 與已登入工作區的 Query 面板。以 Router 看匹配、導航與 Loader，以 Query 看 key、觀察者、fetch 和 mutation。Live Query 與 Firebase 連線用瀏覽器 Network、Emulator 及集合狀態追查；調整訂閱前後比較實際 Listen 與取消時機。使用合成帳戶及資料。正式建置檢查排除 Devtools。

## 從需求走到驗收

**Issues 的搜尋、展開與編輯。** 能被書籤保存的條件交給 Router；依登入者挑選哪些議題、如何計數與排序，交給可獨立測試的視圖查詢；清單直接用穩定 Issue ID 管理展開。Virtual 僅縮小掛載到 DOM 的範圍。新增與留言由 Form 保存草稿，Query mutation 負責送出、重試後的快取更新。驗收時從已篩選的清單進入詳情再返回，並用長清單驗證捲動、展開與完整清單模式。[視圖查詢](../../src/contexts/repository/application/queries/issue/select-issue-view.ts) · [資料入口](../../src/app/features/repository/issue/issue-queries.ts) · [瀏覽器驗收](../../tests/browser/issue-views.spec.ts)

**Pulse 的期間切換與圖表。** 使用者選的天數由路由傳入查詢，伺服器驗證讀取權並依 UTC 統計；Charts 直接呈現回傳的每日資料。若圖上的數字有疑問，先比對伺服器結果與同一日期的文字值，再查比例尺。用同一筆 Issue 的多次關閉事件驗證「次數」與「不同 Issue 數」，切換 7／30 天並重整可驗證路由與快取範圍。[Pulse 入口](../../src/routes/functions/repository/pulse/read-pulse.functions.ts) · [圖表](../../src/app/features/repository/pulse/pulse-chart.tsx) · [統計測試](../../src/contexts/repository/tests/integration/pulse/read-pulse.test.ts)

**新功能需要讀資料時。** 先找資料擁有者與既有讀取契約。可由 Rules 直接授權的既有集合沿用 Live Query。需要伺服器判定可見範圍的內容沿用具名 Query，需即時更新時以[變更訊號](operations.md#firebase-用戶端協定)觸發重讀。若要新增伺服器操作，再依消費端選 Start RPC 或 HTTP。驗收包含切換身分、授權撤銷與讀取失敗，避免顯示上一個資源範圍的資料。[即時目錄範例](../../src/app/features/repository/repository/repository-directory.tsx) · [Operation 開發指南](operations.md)

**專案詳情與側欄的請求取證。** 定向案例延後專案側欄摘要，直到詳情中的標題出現，再放行側欄。Playwright 依 Start RPC 的 `projectNumber` 參數計數。相同帳戶與專案從兩次明細查詢降為一次，側欄與詳情皆顯示同筆項目。[請求計數案例](../../tests/browser/projects.spec.ts)

### 在專案根目錄驗證

以下命令依變更範圍獨立選用。Issues 瀏覽器測試依 Playwright 設定啟動 Firebase local Vite；正式產物與隔離另走 Build／Bundle 檢查。[Playwright 設定](../../playwright.config.ts)

```sh
node --test src/contexts/repository/tests/application/issue/select-issue-view.test.ts
pnpm firebase:exec "node --test src/contexts/repository/tests/integration/pulse/read-pulse.test.ts"
pnpm firebase:exec "pnpm exec playwright test tests/browser/issue-views.spec.ts"
```

變更路由、延遲載入或新增客戶端套件時，再執行 `pnpm typecheck`、`pnpm check:architecture`、`pnpm build` 與 `pnpm check:bundle`。Bundle 檢查讀取建置產物，應在建置完成後執行。

工作區外框從目錄公開入口取得帳戶切換與查詢。單一工具的資源識別由瀏覽器安全契約提供。預設及已儲存的 Project Table 共用延遲入口。瀏覽器驗收走兩種視圖，Bundle 驗收核對表格模組的靜態與動態相依。

## 效能改善的取證

以正式使用者旅程定位瓶頸，先記錄固定提交、合成資料規模、身分與資源範圍。以瀏覽器 Network／Playwright 計數同一正式 RPC 的請求及載入時間，以 Emulator 或隔離環境檢查 Firestore 查詢與讀取；比較相同資料及冷／暖載入條件。不得以請求數推定實際 Firestore 計費讀取量。依需求記錄 P50／P95、Bundle 及訂閱數；無實測的項目標示未驗證。

- Router：只在 Loader／BeforeLoad 可安全重跑，且預載成本有收益時使用原生 intent preload。不要全域預載昂貴或私有資料；私有預載必須先建立身分及同一 QueryClient，不能繞過來源授權。
- Query：清單、摘要與明細分別以具名投影與完整 key 區隔；所有消費同一投影的畫面共享 options。只在實際需要時掛載明細觀察者，已由當前 Layout 讀取的側欄僅觀察。依異動影響精準失效，保留授權撤銷與取消機制，不全域放寬私有快取。
- Start：應用內使用具名 Server Function，外部 HTTP 使用具名 Server Route；資源 URL 與方法描述外部契約，不因 REST 命名宣稱執行效能改善。兩種入口共用用例且不互相轉呼叫。已發布契約的變更須先核對消費者。
- Firebase／DB：先縮小投影與授權範圍，再評估批次、Cursor、索引或增量集合；不把尚未需要的完整集合預載到客戶端。Table／Virtual 與延遲載入按實際列數及 Bundle 證據決定。

Projects 側欄的回歸案例在 [projects.spec.ts](../../tests/browser/projects.spec.ts)；初始清單只允許摘要 RPC，展開後僅要求單筆 Project RPC，收合後不保留內容觀察者。另以既有共用詳情案例防止側欄重複讀取。這些是驗收條件，不是已測量的效能數值。

## 接線規格

- URL、搜尋參數與頁面載入查 Router。頁面路由由 `src/app/pages/` 與 `src/app/layouts/` 持有、HTTP 路由在 `src/routes/api/`。Vite 透過 Virtual File Routes 組合具名 Page／Layout 與 HTTP Directory Routes；共用根為 `src/routes/__root.tsx`，Server Functions 不參與路由掃描。路由樹由 Vite 外掛產生。需要應用內用例呼叫時查 Start Server Functions，對外 HTTP 契約查 Server Routes。沿中介層、入站 Adapter 與用例核對 Session、輸入及資源授權。
- 集合訂閱沿 Firestore Snapshot、DB 集合、Live Query 追查。訊號驅動的畫面則核對監聽範圍、版本與原 Query 的重讀。核對集合識別、首次載入及訂閱釋放時機。非訂閱查詢沿 Query 的 key、資料提供者和更新失效條件追查。登入、換帳戶或撤權時驗證舊資料無法跨出原查詢範圍。
- 欄位狀態與驗證查 Form，送出後從用例契約和實際資料來源核對結果。每個查詢範圍共用一條資料路徑，依[應用指引](../../src/app/README.md#mini-app-帳戶與查詢)及來源 Context 追查更新。
- 從正式路由或伺服器入口驗收，涵蓋直接開啟、重新載入、拒絕及適用的失敗恢復。路由、資料載入或序列化邊界變更後檢查正式建置與客戶端 Bundle。

[Intent 與套件設定](../../package.json) · [Vite 接線](../../vite.config.ts) · [App 指引](../../src/app/README.md) · [TanStack Intent](https://github.com/TanStack/intent) · [Router 與 Start 官方儲存庫](https://github.com/TanStack/router) · [DB](https://github.com/TanStack/db) · [Query](https://github.com/TanStack/query) · [Form](https://github.com/TanStack/form)
