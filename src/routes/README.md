# 路由與協定入口

TanStack Start 的 Server Routes 與 Server Functions 負責服務端接入、傳輸驗證及結果映射；不持有業務政策。頁面路由由 [App Page Routes](../app/routes/README.md) 持有。

## 目錄結構

```text
src/routes/
├── __root.tsx          # 根文件、全局頁面框架
├── api/  # 外部 HTTP，handlers/ 排除路由掃描
└── functions/  # Start RPC，排除路由掃描
```

由 Vite Virtual File Routes 掛載 `src/app/routes/` 與 `src/routes/api/`，兩者共享 `__root.tsx`。`api/handlers/` 排除掃描；`functions/` 不掛載於路由樹，是 RPC 傳輸實作而非 File Route。框架根入口 router.tsx、start.ts 及生成的 routeTree.gen.ts 位於 src/ 根層，不搬入此處。

## 職責矩陣

| 構件          | 所有權                                                    | 不負責                      |
| ------------- | --------------------------------------------------------- | --------------------------- |
| __root.tsx    | 根文件及框架殼層接線                                      | 來源業務能力                |
| api/          | HTTP URL、方法、傳輸驗證、狀態碼及回應                    | 業務授權與狀態轉移          |
| api/handlers/ | 具名 HTTP Adapter、請求及結果映射                         | 路由掃描、業務政策          |
| functions/    | 具名 createServerFn、RPC 輸入與身分一致性                 | HTTP URL 宣告、私有業務實作 |

## 靜態依賴

依 [現行靜態依賴矩陣](../../docs/development/architecture.md#靜態依賴)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/ast.md) 核對。從 File Route 的具名頁面或 Loader 追查 App 與讀取 RPC。Loader 查詢的實例見 [Repository 資源路由](../app/routes/_mini-app/repositories/$ownerId/$repositoryId/route.tsx)。外部 HTTP 和 Server Function 的執行端接線可從 [操作清冊](../../docs/development/operations.md) 定位。

## 內部構件分類

| 構件                       | 安置規則                                                                                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| route.tsx / index.tsx      | 頁面 Route、參數、loader、beforeLoad 與具名頁面接線                                                                                                      |
| route.ts / index.ts        | HTTP 方法與 server.handlers 綁定                                                                                                                         |
| -<responsibility>.tsx      | 相鄰路由專用且排除掃描的呈現接線輔助檔                                                                                                                   |
| <operation>.http.server.ts | api/handlers/ 下來源能力的 HTTP Adapter                                                                                                                  |
| <operation>.functions.ts   | functions/ 下具名 RPC                                                                                                                                    |
| Operation Contract         | contexts/<context>/contracts/operations 持有共用 Valibot Schema 及 metadata。RPC 專用的組合格式可取用來源欄位 Schema，由 Routes 驗證該入口的欄位與選項。 |

頁面專用排列歸 app/pages，共用殼層歸 app/layouts，業務 UI、異動與快取歸 Feature／Workflow；Route 僅負責 URL 與傳輸接入。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增構件"] --> A{"URL、導覽、參數或 Loader？"}
  A -->|是| P["app/routes/ · Page Route"]
  A -->|否| B{"對外 HTTP 或 Webhook？"}
  B -->|是| H["api/ · Route / Handler"]
  B -->|否| C{"應用內 RPC？"}
  C -->|是| R["functions/"]
  C -->|否| D{"共用傳輸 schema 或業務政策？"}
  D -->|是| CT["來源 Context"]
  D -->|否| E{"用例與技術依賴組裝？"}
  E -->|是| BOOT["bootstrap/"]
  E -->|否| F{"頁面、互動或流程？"}
  F -->|是| APP["app/"]
  F -->|否| I["核對 Infrastructure / Core 責任"]
```

外部 HTTP 與應用內 RPC 可共用同一 Operation Contract 與業務用例；不因傳輸入口不同建立第二套業務政策。既有平台專屬協定保留原入口。

## 公開入口

Page Route 匯出 TanStack 原生 Route；HTTP 使用 server.handlers 與具名 handler；RPC 使用具名 createServerFn 宣告。頁面資料、回呼及連結插槽經 Props 傳入 App。以 Route.useSearch、Route.useNavigate、Link 與原生型別推導接線，不下放 Route 物件給 Feature。跨域 Tools 的 RPC 專用輸入由 [Tools 傳輸 Schema](functions/tools/native-input.ts) 驗證，經具名 Bootstrap 操作接到各來源用例。共用操作契約見 [操作清冊](../../docs/development/operations.md)，HTTP 清冊見 [api/README.md](api/README.md)。新增操作先定位來源契約及 Bootstrap 公開操作。

儲存庫主分頁的 Content 預設開啟 Files。清單使用 `/repositories/$ownerId/$repositoryId/content/files`，詳情在下一層的 `$fileId`，固定版次以 URL fragment 定位。舊 `/files` 清單與詳情連結會導向相對應的新頁面。檔案查詢、異動、下載與版次由 Content 的 file 模組持有。來源 Repository 的現行作用域與授權透過既有契約取得。[Content 路由](../app/routes/_mini-app/repositories/$ownerId/$repositoryId/content/route.tsx) · [檔案模型](../contexts/content/domain/file/README.md)。

## 命名規範

| 原檔案寫法                                        | Directory Routes 寫法                                         |
| ------------------------------------------------- | ------------------------------------------------------------- |
| organizations.$organizationId.tsx                 | organizations/$organizationId/index.tsx                       |
| actions.index.tsx、actions.runs.$runId.tsx        | actions/index.tsx、actions/runs/$runId/route.tsx              |
| discussions.$discussionNumber.tsx、wiki.$slug.tsx | discussions/$discussionNumber/route.tsx、wiki/$slug/route.tsx |
| api/line/webhook.ts                               | api/line/webhook/route.ts                                     |

Path Params 沿用領域模型 Id、Number、Slug，例如 fileId、discussionNumber、slug；索引與父路由依既有 Route ID，不以改檔名為由改 URL。HTTP Adapter 採 <operation>.http.server.ts，RPC 採 <operation>.functions.ts；具名頁面元件歸 App。[TanStack 檔案命名規範](https://tanstack.com/router/latest/docs/framework/react/routing/file-naming-conventions)。

## 狀態與快取管理

Routes 擁有 Path Params、Search Params、Loader、BeforeLoad、redirect、導航與錯誤邊界。可在 Loader 使用具名查詢 RPC，依既有契約預載資料；來源 Feature 管理 Query Keys、查詢快取、表單及異動，Workflow 協調跨域快取。路由選定帳戶僅為導覽範圍，不能覆寫資源所有者或作為授權依據。身分切換、撤權與晚回請求須依既有 Session／快取契約驗收。

## 開發範例

既有 [HTTP 清冊](api/README.md) 可反查正式 Route、Handler 與 Operation Contract。新增 Mini App 頁面由 app/routes/_mini-app/ 的 Route 接入 app/pages 及 Layout；新增應用內業務操作由來源 Feature 呼叫具名 RPC；外部 HTTP 使用既有方法與 URL 接入同一 Bootstrap 用例。現有 [LINE Webhook](api/line/webhook/route.ts)、[Firebase Token](api/firebase-token/route.ts)、[Firebase Session](api/firebase-session/route.ts) 保持平台專屬接線。依[規格驅動開發](../../docs/development/pnpm.md#驗收入口)及 [App 開發規範](../app/README.md) 執行。

## 驗收

從實際 URL 驗證直連、重載、參數、搜尋與拒絕。異動後重讀結果。外部 HTTP 另核對方法、狀態與回應，使用 `pnpm check:api-docs` 確認清冊同步，必要時以 `pnpm docs:api` 重新產生。涉及框架入口或瀏覽器依賴時，依指南核對正式建置與 Bundle。

共同命令與選測範圍見 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口)。

HTTP API 的 README 由既有生成器維護方法、路徑、Route、服務端模組與契約清冊，作為該目錄的結構索引，不手動複製路由樹。
