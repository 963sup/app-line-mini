# 路由與協定入口

## 路徑責任總覽

傳輸處理格式、身分與結果；不直接呼叫私有 Domain 或資料庫。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Transport Routes"]
    Root --> N1["api · HTTP Route／Handler"]
    Root --> N2["functions · 具名 Server Function／RPC"]
    Root --> N3["__root.tsx · 共同根路由"]
    Root --> N4["Bootstrap · 可信身分與用例接線"]
```

子路徑：[api](api/README.md#diagram-overview) · [functions](functions/README.md#diagram-overview)。

TanStack Start 的 Server Routes 與 Server Functions 負責服務端接入、傳輸驗證及結果映射；不持有業務政策。頁面路由由 [App Page Routes](../app/pages/README.md) 持有。

由 Vite Virtual File Routes 明確掛載具名 App Page／Layout，並掃描 `src/routes/api/`，兩者共享 `__root.tsx`。`api/handlers/` 排除掃描；`functions/` 不掛載於路由樹，是 RPC 傳輸實作而非 File Route。框架根入口 router.tsx、start.ts 及生成的 routeTree.gen.ts 位於 src/ 根層，不搬入此處。

## 職責矩陣

| 構件          | 所有權                                    | 不負責                      |
| ------------- | ----------------------------------------- | --------------------------- |
| __root.tsx    | 根文件及框架殼層接線                      | 來源業務能力                |
| api/          | HTTP URL、方法、傳輸驗證、狀態碼及回應    | 業務授權與狀態轉移          |
| api/handlers/ | 具名 HTTP Adapter、請求及結果映射         | 路由掃描、業務政策          |
| functions/    | 具名 createServerFn、RPC 輸入與身分一致性 | HTTP URL 宣告、私有業務實作 |

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/verification/ast.md) 核對。從 File Route 的具名頁面或 Loader 追查 App 與讀取 RPC。Loader 查詢的實例見 [Repository 資源路由](../app/layouts/repository/repository-route.tsx)。外部 HTTP 和 Server Function 的執行端接線可從 [操作清冊](../../docs/development/operations.md) 定位。

## 內部構件分類

| 構件                       | 安置規則                                                                                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| route.ts / index.ts        | HTTP 方法與 server.handlers 綁定                                                                                                                         |
| <operation>.http.server.ts | api/handlers/ 下來源能力的 HTTP Adapter                                                                                                                  |
| <operation>.functions.ts   | functions/ 下具名 RPC                                                                                                                                    |
| Operation Contract         | contexts/<context>/contracts/operations 持有共用 Valibot Schema 及 metadata。RPC 專用的組合格式可取用來源欄位 Schema，由 Routes 驗證該入口的欄位與選項。 |

頁面專用排列歸 app/pages，共用殼層歸 app/layouts，業務 UI、異動與快取歸 Feature／Workflow；Route 僅負責 URL 與傳輸接入。

## 程式安置決策樹

先依[全庫決策樹](../README.md#程式安置決策樹)判定主要責任。用例與技術依賴由 Bootstrap 組裝，頁面、互動與流程歸 App，其餘再核對 Infrastructure 或 Core。

入口處理什麼？ （頁面 URL、導覽、參數或 Loader）→ 具名 Page 或 Layout 的 Native Route；入口處理什麼？ （對外 HTTP 或 Webhook）→ api/ 的 Route 或 Handler；入口處理什麼？ （應用內 RPC）→ functions/；入口處理什麼？ （共用傳輸 schema 或業務政策）→ 來源 Context；入口處理什麼？ （其他）→ 依全庫決策樹核對組裝、呈現或技術責任。

外部 HTTP 與應用內 RPC 可共用同一 Operation Contract 與業務用例；不因傳輸入口不同建立第二套業務政策。既有平台專屬協定保留原入口。

## 公開入口

Page Route 匯出 TanStack 原生 Route；HTTP 使用 server.handlers 與具名 handler；RPC 使用具名 createServerFn 宣告。頁面資料、回呼及連結插槽經 Props 傳入 App。以 Route.useSearch、Route.useNavigate、Link 與原生型別推導接線，不下放 Route 物件給 Feature。跨功能頁面直接使用來源具名操作契約及 Bootstrap 接線，不保留泛用分派協定。共用操作契約見 [操作清冊](../../docs/development/operations.md)，HTTP 清冊見 [api/README.md](api/README.md)。新增操作先定位來源契約及 Bootstrap 公開操作。

儲存庫主分頁的 Content 預設開啟文件 /content/documents。子頁依序為檔案、文件，切換時保留分支。舊 /content/slots 保留分支並轉到檔案清單。檔案清單使用 `/repositories/$ownerId/$repositoryId/content/files`，詳情在下一層的 `$fileId`，固定版次以 URL fragment 定位。舊 `/files` 清單與詳情連結會導向相對應的新頁面。檔案查詢、異動、下載與版次由 Content 的 file 模組持有。來源 Repository 的現行作用域與授權透過既有契約取得。[Content 路由](../app/layouts/repository/content-route.tsx) · [檔案模型](../contexts/resource/domain/information/file/README.md)。

## 命名規範

頁面使用具業務語意的檔案名稱，HTTP 仍使用 Directory Routes。例如 `pages/account/organization-route.tsx`、`layouts/repository/actions-route.tsx` 與 `api/line/webhook/route.ts`。

Path Params 沿用領域模型 Id、Number、Slug，例如 fileId、discussionNumber、slug；索引與父路由依既有 Route ID，不以改檔名為由改 URL。HTTP Adapter 採 <operation>.http.server.ts，RPC 採 <operation>.functions.ts；具名頁面元件歸 App。[TanStack 檔案命名規範](https://tanstack.com/router/latest/docs/framework/react/routing/file-naming-conventions)。

## 狀態與快取管理

Routes 擁有 Path Params、Search Params、Loader、BeforeLoad、redirect、導航與錯誤邊界。可在 Loader 使用具名查詢 RPC，依既有契約預載資料；來源 Feature 管理 Query Keys、查詢快取、表單及異動，Workflow 協調跨域快取。路由選定帳戶僅為導覽範圍，不能覆寫資源所有者或作為授權依據。身分切換、撤權與晚回請求須依既有 Session／快取契約驗收。

## 開發範例

既有 [HTTP 清冊](api/README.md) 可反查正式 Route、Handler 與 Operation Contract。新增 Mini App 頁面由具名 Page 或 Layout 的原生 Route 接入 Vite Virtual File Routes；新增應用內業務操作由來源 Feature 呼叫具名 RPC；外部 HTTP 使用既有方法與 URL 接入同一 Bootstrap 用例。現有 [LINE Webhook](api/line/webhook/route.ts)、[Firebase Token](api/firebase-token/route.ts)、[Firebase Session](api/firebase-session/route.ts) 保持平台專屬接線。依 [App 開發規範](../app/README.md) 執行。

## 驗收

從實際 URL 驗證直連、重載、參數、搜尋與拒絕。異動後重讀結果。外部 HTTP 另核對方法、狀態與回應，使用 `pnpm check:api-docs` 確認清冊同步，必要時以 `pnpm docs:api` 重新產生。涉及框架入口或瀏覽器依賴時，依指南核對正式建置與 Bundle。

HTTP API 的 README 由既有生成器維護方法、路徑、Route、服務端模組與契約清冊，作為該目錄的結構索引，不手動複製路由樹。

<a id="architecture"></a>

## 架構與責任

### 責任與依賴

共用根承接框架殼層 → api 掛載 HTTP；api 掛載 HTTP → api/handlers 排除掃描；共用根承接框架殼層 → functions 提供 RPC；共用根承接框架殼層 → App 宣告頁面。

[共用根](__root.tsx) · [App](../app/README.md)

[本層職責矩陣](README.md) · [跨層依賴](../../docs/development/architecture.md) · [設計取捨](#spec-設計決策)

<a id="spec"></a>

## 驗收規格

### 使用需求

內部 UI 與外部呼叫端能依各自協定執行相同業務意圖，得到一致的來源判定。 範圍見[本層責任](#architecture)。

### 驗收案例

依[驗收指南](../../docs/development/workflow/pnpm.md)選擇適用入口。

兩種入口以相同資格及資源執行同一意圖 → 來源判定一致，回應各自符合傳輸契約；RPC 要求的主體與已驗證工作階段不符 → 拒絕操作，沒有業務寫入或私有資料回傳。

### 延伸驗證

檢查生成路由樹，確認 handlers 與 RPC 沒有成為頁面路由。

<a id="spec-設計決策"></a>

### 設計決策

HTTP 保留已發布方法、路徑與狀態碼。RPC 以伺服器驗證的 Principal 執行，expectedSubject 只用於比對工作階段，避免呼叫端自行指定身分。

<a id="spec-圖解"></a>

### 圖解

圖中方法名僅示意順序。

RPC 先核對 Session 與可信 subject；相符才進入來源用例授權，不相符直接拒絕。

## 施工順序

### 變更時的建議順序

依操作指南對應傳輸入口與來源 Operation → 核對資源與動作組合、輸入驗證和回應映射；核對資源與動作組合、輸入驗證和回應映射 → 依驗收案例對照變更前後結果；依驗收案例對照變更前後結果 （未覆蓋條件）→ 記入核對清單。

[操作指南](../../docs/development/operations.md) · [驗收案例](#spec) · [核對清單](#todo)

<a id="todo"></a>

## 待核對

### 後續變更時核對

- [ ] 檢查生成路由樹，確認 handlers 與 RPC 沒有成為頁面路由。
- [ ] 依[驗收案例](#spec)記錄「RPC 要求的主體與已驗證工作階段不符」的重現步驟、實際結果與證據位置。
