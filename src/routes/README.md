# 路由與協定入口

TanStack Start 的 Page Routes、Server Routes 與 Server Functions 負責接入、傳輸驗證及結果映射；不持有業務政策。

本文件細化現行 [架構規範](../../docs/development/architecture.md) 與各目錄 AGENTS.md，不取代其限制。[V2](../../docs/development/architecture-change-v2.md) 為目標架構；未完成遷移及驗收的規則不得自動生效。

## 目錄結構

```text
src/routes/
├── __root.tsx          # 根文件、全局頁面框架
├── _mini-app/  # 無路徑父路由及頁面區段
├── api/  # 外部 HTTP，handlers/ 排除路由掃描
└── functions/  # Start RPC，排除路由掃描
```

維持現有 Directory Routes；`api/handlers/` 與 `functions/` 是傳輸實作，不是 File Route。框架根入口 router.tsx、start.ts 及生成的 routeTree.gen.ts 位於 src/ 根層，不搬入此處。

## 職責矩陣

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| __root.tsx | 根文件及框架殼層接線 | 來源業務能力 |
| _mini-app/ | 頁面 Route、參數、搜尋、Loader、BeforeLoad、導覽與 Outlet | 頁面組合私有實作、表單異動 |
| api/ | HTTP URL、方法、傳輸驗證、狀態碼及回應 | 業務授權與狀態轉移 |
| api/handlers/ | 具名 HTTP Adapter、請求及結果映射 | 路由掃描、業務政策 |
| functions/ | 具名 createServerFn、RPC 輸入與身分一致性 | HTTP URL 宣告、私有業務實作 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph ROUTES["routes/"]
    ROOT["__root.tsx"]
    PAGE["_mini-app/ · Page Routes"]
    HTTP["api/ · Server Routes"]
    HANDLER["api/handlers/"]
    RPC["functions/ · Server Functions"]
    HTTP --> HANDLER
    PAGE -->|具名查詢| RPC
  end
  subgraph APP["app/ · 公開 UI"]
    UI["Page / Layout / Feature"]
    STYLE["styles/"]
  end
  subgraph SERVER["服務端公開介面"]
    BOOT["bootstrap/ · 具名操作"]
    TECH["infrastructure/http/ · 具名機制"]
    ENV["具名服務端環境或平台介面"]
  end
  subgraph CONTRACTS["公開契約與基礎"]
    CLIENT["Context Client Contracts"]
    OP["Operation Contracts"]
    CORE["core/"]
    PRIM["shadcn/"]
  end
  ROOT --> UI
  ROOT --> STYLE
  PAGE --> UI
  PAGE --> CLIENT
  PAGE --> PRIM
  HTTP --> BOOT
  HANDLER --> BOOT
  RPC --> BOOT
  RPC --> OP
  HANDLER --> OP
  HTTP --> OP
  HANDLER --> TECH
  RPC --> TECH
  HTTP --> ENV
  HANDLER --> CORE
  RPC --> CORE
  UI --> RPC
```

箭頭表示主要靜態依賴，subgraph 只表達責任；UI → RPC 限來源 Feature（Page Route Loader 亦可使用具名查詢），不授權 Page 或 Layout 直接呼叫。RPC 的服務端依賴經 Start 轉換隔離，不代表瀏覽器載入 Bootstrap。

## 依賴白名單

| 匯入來源 | 允許依賴 | 禁止或限制 |
| --- | --- | --- |
| Page Route / Root | 具名 App Page、Layout、Feature、shadcn、樣式、客戶端契約、其他合法頁面路由；Loader 的具名查詢 RPC | 禁止直接平台資料讀寫、業務狀態與表單異動 |
| api/ | 具名 HTTP handler、Bootstrap 公開操作、來源傳輸契約、Core、HTTP 機制及具名環境或平台介面 | 不匯入 App 或 Context 私有實作 |
| api/handlers/ | 來源公開契約、Bootstrap、HTTP 機制及必要具名服務端介面 | 不持有業務規則 |
| functions/ | Bootstrap、來源傳輸契約、Start middleware、Core、HTTP 機制及必要具名服務端介面 | 特權依賴僅供 Server Handler，不得進入 Browser Bundle |

依 [架構矩陣](../../docs/development/architecture.md#靜態依賴) 與目錄 AGENTS.md 判定。相鄰路由輔助模組須使用框架排除命名，不可藉此繞過公開入口。檢查實際解析路徑、型別匯入、再匯出及動態匯入；未明確允許的跨層依賴不得新增。

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| route.tsx / index.tsx | 頁面 Route、參數、loader、beforeLoad 與具名頁面接線 |
| route.ts / index.ts | HTTP 方法與 server.handlers 綁定 |
| -<responsibility>.tsx | 相鄰路由專用且排除掃描的呈現接線輔助檔 |
| <operation>.http.server.ts | api/handlers/ 下來源能力的 HTTP Adapter |
| <operation>.functions.ts | functions/ 下具名 RPC |
| Operation Contract | contexts/<context>/contracts/operations；共用 Valibot schema 及 metadata，不複製至 Routes |

頁面專用排列歸 app/pages，共用殼層歸 app/layouts，業務 UI、異動與快取歸 Feature／Workflow；Route 僅負責 URL 與傳輸接入。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增構件"] --> A{"URL、導覽、參數或 Loader？"}
  A -->|是| P["Page Route"]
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

Page Route 匯出 TanStack 原生 Route；HTTP 使用 server.handlers 與具名 handler；RPC 使用具名 createServerFn 宣告。頁面資料、回呼及連結插槽經 Props 傳入 App。以 Route.useSearch、Route.useNavigate、Link 與原生型別推導接線，不下放 Route 物件給 Feature。共用操作契約見 [操作清冊](../../docs/development/operations.md)，HTTP 清冊見 [api/README.md](api/README.md)。新增操作先定位來源契約及 Bootstrap 公開操作。

## 命名規範

| 原檔案寫法 | Directory Routes 寫法 |
| --- | --- |
| organizations.$organizationId.tsx | organizations/$organizationId/index.tsx |
| actions.index.tsx、actions.runs.$runId.tsx | actions/index.tsx、actions/runs/$runId/route.tsx |
| discussions.$discussionNumber.tsx、wiki.$slug.tsx | discussions/$discussionNumber/route.tsx、wiki/$slug/route.tsx |
| api/line/webhook.ts | api/line/webhook/route.ts |

Path Params 沿用領域模型 Id、Number、Slug，例如 fileId、discussionNumber、slug；索引與父路由依既有 Route ID，不以改檔名為由改 URL。HTTP Adapter 採 <operation>.http.server.ts，RPC 採 <operation>.functions.ts；具名頁面元件歸 App。[TanStack 檔案命名規範](https://tanstack.com/router/latest/docs/framework/react/routing/file-naming-conventions)。

## 狀態與快取管理

Routes 擁有 Path Params、Search Params、Loader、BeforeLoad、redirect、導航與錯誤邊界。可在 Loader 使用具名查詢 RPC，依既有契約預載資料；來源 Feature 管理 Query Keys、查詢快取、表單及異動，Workflow 協調跨域快取。路由選定帳戶僅為導覽範圍，不能覆寫資源所有者或作為授權依據。身分切換、撤權與晚回請求須依既有 Session／快取契約驗收。

## Mini App 帳戶與查詢

Mini App 以 `_mini-app/route.tsx` 作為無路徑父路由。首頁、儀表板、探索、搜尋、通知與個人檔案分別位於 `/`、`/dashboard`、`/explore`、`/search`、`/notifications` 與 `/profile`。公開個人檔案由 `/profile/$accountId` 識別，`tab` 選擇檔案內檢視。首頁將舊版 `?view=` 連結重新導向對應頁面，保留查詢字串與片段，`workspace` 與 `team` 保留為帳戶與團隊選擇參數。路由內的選定帳戶用於導覽，資源頁依路徑指定的所有者讀取資料。

新增頁面沿用父層身分範圍與 Outlet；區段共用構件依 App 分層安置。LINE Token Exchange、Firebase Session 及 Webhook 沿既有具名入口及協定；服務端驗證的 UID 才能建立可信 Principal，subject／expectedSubject 只用於會話一致性比對。不得以 Route 參數、LINE Profile 或客戶端帳戶選擇替代授權。

## 錯誤處理

路由負責框架錯誤邊界、redirect 及 not-found 等傳輸／導航映射；HTTP 保留已登記狀態碼、回應、快取與 envelope，RPC 保留既有輸出及 Session 協定。共用技術映射使用 infrastructure/http，UI 錯誤呈現使用 app/feedback，業務拒絕由來源用例判定。Webhook 保留原始 Request 供服務端驗簽，不能先重新序列化；無效簽章不得分派。不得外洩服務端診斷或憑證。

## 開發範例

既有 [HTTP 清冊](api/README.md) 可反查正式 Route、Handler 與 Operation Contract。新增 Mini App 頁面由 _mini-app/ 的 Route 接入 app/pages 及 Layout；新增應用內業務操作由來源 Feature 呼叫具名 RPC；外部 HTTP 使用既有方法與 URL 接入同一 Bootstrap 用例。現有 [LINE Webhook](api/line/webhook/route.ts)、[Firebase Token](api/firebase-token/route.ts)、[Firebase Session](api/firebase-session/route.ts) 保持平台專屬接線。依[規格驅動開發](../../docs/development/pnpm.md#驗收入口)及 [App 開發規範](../app/README.md) 執行。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| pnpm check:architecture | 路由 ID、公開入口、AST 邊界、掃描排除與依賴方向 |
| pnpm check:contracts；pnpm check:api-docs | 具名契約、HTTP 方法／路徑／狀態及清冊一致 |
| pnpm typecheck | Route Params、Search、Loader 與 RPC 型別正確 |
| pnpm build；pnpm check:bundle | 生成路由樹、RPC 識別相容、特權依賴隔離 |
| 受影響瀏覽器及 HTTP 測試 | 深層連結、重載、返回、參數、拒絕、回應與狀態結果 |

若修改 API 清冊對應，使用 pnpm docs:api 生成；不得手改生成的 Route Tree 或 API 表。保留既有公開路徑、RPC 識別、方法及 Session 協定，契約變更須另行明確決策。

## 驗收

從實際 URL 驗證直接重載、參數與搜尋條件、錯誤及無權限情境。修改寫入入口時重讀結果，驗證拒絕時資料原狀。外部 HTTP 另核對方法、請求與回應契約。執行 `pnpm check:architecture` 及對應瀏覽器或 HTTP 測試。

依 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口) 選測；重大跨層改動、發布完整驗收或明確要求時用 pnpm verify:full；文件新增不等同測試通過。
