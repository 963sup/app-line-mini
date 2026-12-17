# UI 架構驗收

規則來源為[靜態依賴矩陣](../architecture.md#靜態依賴)、[職責與驗收矩陣](../architecture.md#職責與驗收矩陣)和各層 AGENTS.md。本頁記錄檢查方式及需要保留的既有接線。

## 覆蓋範圍與執行方式

使用整個工作樹的有向 AST 圖盤點 `src/shadcn`、`src/app`、頁面 Routes 與 HTTP／RPC 傳輸入口。以來源目錄、匯入方向、公開入口、外部套件及呼叫形狀定位候選違規。Graphify 補充符號與呼叫關係，Repomix 封裝指定來源供對讀，TypeScript Native LSP 確認個別定義及引用。

| 規則               | 可執行檢查                                                                                                                               | 需要另外驗證的內容                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 基礎 UI 與領域隔離 | 架構檢查拒絕 shadcn 跨層匯入、原生 Node API、已識別的平台 SDK 與 TanStack 資料／路由套件。                                               | Registry 元件的粒度、鍵盤與焦點行為。                             |
| 領域能力與公開契約 | 架構檢查驗證 Feature 所有者、跨邊界的公開入口、Context 契約、伺服器保護及依賴循環。                                                      | Query key 是否符合來源可見性，元件能否獨立組合。                  |
| 跨域組合與流程     | 架構檢查拒絕私有匯入、反向依賴以及 Widget／Workflow 直接依賴 RPC 或基礎設施。Widget 也檢查 TanStack 資料套件匯入及直接呼叫 Web Storage。 | 操作順序、局部成功、重送識別與快取更新是否對應實際資源。          |
| 頁面、外框與路由   | 架構檢查核對公開入口、路由命名及 Router 匯入。頁面、版型與頁面路由的資料套件匯入檢查包含別名、命名空間、再匯出及動態匯入。               | Loader 呼叫的操作是否為查詢，以及導航、重載、返回及外框可存取性。 |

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

架構檢查使用真實模組路徑。外部套件使用已知名稱辨識，傳遞依賴、動態執行及領域語意由 Bundle 檢查、來源審查及代表性瀏覽器流程補足。工具覆蓋與使用者旅程的驗收範圍分別記錄。

## 保留接線與例外

判讀跨域更新時，先分清誰持有資料，再查誰協調重讀。箭頭表示使用關係。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Shell["Workspace Shell"] --> Client["建立登入範圍的 QueryClient 並掛載 Provider"]
    Layout["Project 或 Repository 版型"] --> Feature["具名 Feature 入口"]
    Widget["Widget 組合已授權能力"] --> Feature
    Workflow["Workflow 協調跨域更新"] --> Keys["Feature 公開的查詢鍵"]
    Feature --> Query["來源查詢與異動"]
    Workflow -->|篩選需要重讀的查詢| Client
    Query --> Client
```

- Workspace Shell 的靜態例外限 `QueryClient` 與 `QueryClientProvider` 兩個具名匯入。
- Repository 及 Project 版型使用具名 Feature 讀取所需的資源範圍並呈現載入、拒絕及重試。網址與導航由 App 的頁面路由與版型路由接線。
- 移轉儲存庫可同時影響來源與目的 Owner 的投影。[移轉後重讀](../../../src/app/workflows/repository-changes/use-repository-change-refresh.ts)由 Workflow 篩出目前使用者的帳戶、儲存庫、專案、內容與通知查詢，再按具體鍵刷新。驗收時確認其他身分與無關操作不受影響。
- Project／Repository 父 Layout 的具名公開容器查詢 RPC 仍用於只讀 Loader 與存取條件。靜態邊界能檢查傳輸入口與依賴方向，操作用途由用例與呼叫位置確認。
- 基礎 UI 的外部 UI、圖表與語法顯示套件屬 registry 公開依賴。Firebase、LIFF 與地圖由具名瀏覽器介面供來源 Feature 使用。

## 深度複查與退化防護

- **跨域協調**。組織 Repository 存取變更後，Project 和帳戶目錄的更新由既有儲存庫變更 Workflow 統一接線。Widget 提供授權後的能力組合。
- **公開入口**。Widget 與 Workflow 的 `index.ts` 只能具名再匯出本能力。純查詢鍵入口只能匯入型別。架構反例涵蓋萬用匯出與代為暴露 Feature。Workflow 可使用 Feature 具名發布的純查詢鍵，避免複製查詢字串，或為查詢鍵載入 UI。
- **通用元件及傳輸**。通用元件依 registry 管理互動原語，可保留需共同管理可存取性或互動狀態的組合。HTTP 與 RPC 驗證及傳輸回應由各入口維護，領域政策沿 Bootstrap 接到來源用例。相同的接線形狀由既有公開契約及 middleware 支援。
