# TanStack 能力矩陣

資源範圍依 [TanStack 官方 Libraries JSON](https://tanstack.com/api/data/libraries) 的產品 ID，套件入口依該產品的官方文件。盤點日期為 2026-12-04。安裝版本以 pnpm-lock.yaml 為準。下表中的套件名稱皆位於 @tanstack scope。

| 產品 | 原生入口 | 選用規則與責任 |
|---|---|---|
| Start | react-start | SSR、Server Functions 與 HTTP 入口。伺服器端操作驗證 Firebase 身分與資源權限。 |
| Router | react-router、router-cli | 網址、搜尋條件、頁面生命週期與一次性 loader。網址可表示的狀態交給路由。 |
| Query | react-query、react-router-ssr-query | 需要共享與背景更新的非訂閱 RPC 或外部查詢。以 queryOptions 定義一次，loader 與元件使用同一個 key。 |
| DB | react-db、query-db-collection、react-router-with-db | 跨記錄關聯、即時集合與樂觀更新。Firestore 保存實體，客戶端集合提供 Live Query 投影。RC API 依鎖檔驗證。 |
| Store | react-store | 跨元件共用的本地互動狀態。單一元件用 React state。 |
| Table | react-table | 分頁、排序、選取與欄位模型。原始資料由 loader、Query 或集合提供。 |
| Charts | react-charts | 在圖表所在的頁面分割點載入，直接繪製既有資料投影。 |
| Form | react-form | 複雜欄位驗證與草稿。提交呼叫既有 Command，由伺服器重新驗證。 |
| Virtual | react-virtual | 長清單或表格的可視範圍。以量測結果決定是否啟用。 |
| Pacer | react-pacer | UI 輸入的 debounce、throttle 與排程。LINE 投遞仍由既有持久佇列負責。 |
| Hotkeys | react-hotkeys | 有鍵盤的介面在元件範圍註冊，提供等價的觸控操作。 |
| AI | ai、ai-react | 模型呼叫與金鑰放在 server adapter。UI 使用已授權的串流端點。供應商依服務契約選擇。 |
| Markdown | markdown/react | 呈現文件或串流內容。依內容來源審查自訂連結與 HTML 處理。 |
| Highlight | highlight/core | 程式碼區塊按需載入語言與主題。 |
| Redact | redact | 實驗用 React 相容 runtime。在獨立建置驗證 hydration 和 LINE 流程後才切換。 |
| Devtools | react-devtools、devtools-vite 與各產品面板 | 本機設定 TANSTACK_DEVTOOLS=1 後啟動開發伺服器。 |
| Config | config | 官方套件已標示 deprecated。配置與 ESLint 工具隔離在 tools/tanstack，使用相容的 TypeScript 5 與 Vite 7。 |
| CLI | cli | 建立應用、套用模板與 add-ons。業務操作交由 feature:new 建立。 |
| Intent | intent | 使用 pnpm exec intent list 檢查本機技能；以 intent load 載入工作所需技能。 |
| Oracles | oracles | 實驗性行為模型測試。以獨立模型驗證領域不變量與操作歷史。 |

## 功能決策

在 UI 功能契約的 `tanstack` 欄位選用套件，變更後重啟 Vite。[可選項目](../../scripts/generate/feature.schema.json) · [腳手架分工](./feature-generation.md#tanstack-專案與業務功能)

## 使用規則

- **MUST** 私人 Collection 依 Firebase UID、工作區及查詢條件共用訂閱。登出、撤權或切換帳戶時，取消受影響的訂閱並清除不可見資料。離線資料也須能按身分清除。
- **MUST** 樂觀寫入以 Firestore 伺服器確認為準，遭拒時回復。Snapshot 已更新的集合同步至 UI，禁止再寫入 Query 快取或呼叫 `invalidateQueries` 重查。
- **MUST** Router 的 SSR 預載查詢使用獨立 QueryClient 與官方 hydration。Loader 和 UI 共用 query options。私人查詢鍵包含操作、搜尋、資源與身分，撤權時清除私人結果。
- **MUST** 伺服器憑證留在伺服器，LINE token 限於登入邊界。正式 SPA shell 排除開發面板與 LINE 替身，gzip 上限為 195,000 bytes。

## 現行接線

生成器為公開 Query 頁面接入 Router 預載。私人頁面由 Session loader 確認身分，資料操作在實際伺服器入口驗證權限。[即時讀取切換約束](firebase-migration.md#即時讀取的切換約束)

## 工具與實驗功能

- 本機執行 `TANSTACK_DEVTOOLS=1 pnpm dev` 會載入 Router 面板，其他面板依功能契約選用 Query、Table、Form、Hotkeys、Pacer 或 AI。正式建置會排除這個入口。
- 在獨立目錄使用 `TANSTACK_REDACT=1 pnpm build` 可建立 Redact 實驗產物。React 為預設 runtime。實驗產物與預設建置均使用相同的 LINE 與路由驗收流程。
- Node 24、React 19、TypeScript 7、Vite 8 用於應用程式。隔離工具使用 TypeScript 5.9 與 Vite 7，並提供 Query、Router、Start 與 Oracles 的 ESLint 套件。開發工具的相依版本覆寫集中在 [pnpm workspace 設定](../../pnpm-workspace.yaml)，升級時重新驗證 CLI 的官方目錄讀取及 React 專案生成。

執行 `pnpm verify:tanstack-catalog` 會直接讀取官方目錄，比對矩陣的全部產品名稱與已宣告的主要套件。此檢查需要網路。日常的 `pnpm verify:full` 依鎖檔離線檢查產品程式。
