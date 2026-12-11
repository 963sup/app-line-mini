# UI 架構驗收

規則來源為[靜態依賴矩陣](architecture.md#靜態依賴)、[職責與驗收矩陣](architecture.md#職責與驗收矩陣)（我們正在前往 [V2 目標架構](architecture-change-v2.md)）和各層 AGENTS.md。本頁記錄檢查方式及需要保留的既有接線。

## 覆蓋範圍與執行方式

使用整個工作樹的有向 AST 圖盤點 `src/shadcn`、`src/app`、頁面 Routes 與 HTTP／RPC 傳輸入口。以來源目錄、匯入方向、公開入口、外部套件及呼叫形狀定位候選違規。Graphify 補充符號與呼叫關係，Repomix 封裝指定來源供對讀，TypeScript Native LSP 確認個別定義及引用。

| 規則               | 可執行檢查                                                                                                                 | 需要另外驗證的內容                                                |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 基礎 UI 與領域隔離 | 架構檢查拒絕 shadcn 跨層匯入、原生 Node API、已識別的平台 SDK 與 TanStack 資料／路由套件。                                 | Registry 元件的粒度、鍵盤與焦點行為。                             |
| 領域能力與公開契約 | 架構檢查驗證 Feature 所有者、跨邊界的公開入口、Context 契約、伺服器保護及依賴循環。                                        | Query key 是否符合來源可見性，元件能否獨立組合。                  |
| 跨域組合與流程     | 架構檢查拒絕私有匯入、反向依賴以及 Widget／Workflow 直接依賴 RPC 或基礎設施。                                              | 操作順序、局部成功、重送識別與快取更新是否對應實際資源。          |
| 頁面、外框與路由   | 架構檢查檢查公開入口、路由命名及 Router 匯入。頁面、版型與頁面路由的資料套件匯入檢查包含別名、命名空間、再匯出及動態匯入。 | Loader 呼叫的操作是否為查詢，以及導航、重載、返回及外框可存取性。 |

在儲存庫根目錄執行：

```sh
pnpm check:architecture
node --test tests/architecture/boundaries.test.mjs tests/architecture/source-ast.test.mjs tests/integration/ui-boundaries.test.ts
node tests/architecture/architecture.ts --view
pnpm typecheck
pnpm lint
pnpm build
pnpm check:bundle
pnpm check:build-smoke
```

本輪 AST 視圖涵蓋 411 個 UI 與傳輸模組，包括 67 個基礎 UI、103 個 Feature、9 個 Widget、9 個 Workflow、45 個 Page、15 個 Layout、1 個共用呈現工具、63 個頁面路由及 99 個 HTTP／RPC 模組。模組計數依檔案歸屬，路由 ID 與 RPC 宣告另由 AST 擷取。

架構檢查使用真實模組路徑。外部套件使用已知名稱辨識，傳遞依賴、動態執行及領域語意由 Bundle 檢查、來源審查及代表性瀏覽器流程補足。工具覆蓋與使用者旅程的驗收範圍分別記錄。

## 本輪違規與調整

| 原因                                                             | 原責任位置               | 調整後                                                 |
| ---------------------------------------------------------------- | ------------------------ | ------------------------------------------------------ |
| Account 畫面兩處接線直接更新 IAM 成員查詢。                      | Owner Account Page       | 重用 Workspace Workflow 的具名更新回呼。               |
| 儲存庫移轉後的快取更新位於設定頁。                               | Repository Settings Page | 使用儲存庫變更 Workflow 提供的移轉後回呼。             |
| Issue 異動及刪除儲存庫後的 Project 更新由版型持有 Query Client。 | Repository Layout        | 版型透過 Context 傳遞 Workflow 的更新回呼。            |
| 只比對呼叫名稱會漏掉重新命名或命名空間匯入。                     | AST 架構檢查             | 在匯入邊檢查呈現層資料套件及基礎 UI 隔離，並保留反例。 |
| 搜尋 Feature 指引將網址搜尋詞歸給 Feature。                      | Explore 搜尋 AGENTS.md   | Routes 提供網址和搜尋接線，Feature 管理輸入及送出。    |

## 保留接線與例外

- 工作區 shell 建立登入範圍的 Query Client 並掛載 Provider。靜態例外允許該檔的兩個具名匯入，查詢與異動 Hooks 由 Feature 或 Workflow 管理。
- Repository 及 Project 版型使用具名 Feature 讀取所需的資源範圍並呈現載入、拒絕及重試。網址與導航由 Routes 接線。
- 移轉儲存庫可同時影響來源與目的 Owner 的多種投影。本輪保留既有工作區 Query Client 的全範圍失效，將責任放入 Workflow。
- Page Route 的公開查詢 RPC 仍用於 loader 與存取條件。靜態邊界能檢查傳輸入口與依賴方向，操作用途由用例與呼叫位置確認。
- 基礎 UI 的外部 UI、圖表與語法顯示套件屬 registry 公開依賴。Firebase、LIFF 與地圖由具名瀏覽器介面供來源 Feature 使用。

## 深度複查與退化防護

- **領域快取**。合約的查詢鍵使用 `contract` 作為前綴。工作區撤權流程原先比對 `contract.`，漏掉該操作者已載入的合約。正式 Workflow 現在沿用合約 Feature 的查詢鍵契約，快取測試透過實際撤權操作確認舊資料失效，並驗證其他操作者的快取隔離。
- **跨域協調**。組織 Repository 存取變更後，Project 和 Explore 的更新由既有儲存庫變更 Workflow 統一接線。Widget 提供授權後的能力組合。
- **表單粒度**。合約辨識的基本資料與履約標的共用本流程的文字欄位呈現，沿用既有 shadcn 欄位與輸入元件。各欄位保有其驗證、錯誤關聯及表單狀態。檔案收據與合約請求識別仍分別保留，因為檔案寫入成功與合約寫入成功具有不同重送語意。
- **公開入口**。Widget 與 Workflow 的 `index.ts` 只能具名再匯出本能力。純查詢鍵入口只能匯入型別。架構反例涵蓋萬用匯出與代為暴露 Feature。Workflow 可使用 Feature 具名發布的純查詢鍵，避免複製查詢字串，或為查詢鍵載入 UI。
- **通用元件及傳輸**。通用元件依 registry 管理互動原語，可保留需共同管理可存取性或互動狀態的組合。HTTP 與 RPC 驗證及傳輸回應由各入口維護，領域政策沿 Bootstrap 接到來源用例。相同的接線形狀由既有公開契約及 middleware 支援。
