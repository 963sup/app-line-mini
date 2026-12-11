# TanStack Start 架構

**狀態：現行生效架構。** 本文與適用 AGENTS.md、架構檢查共同界定現行分層及依賴。V1 是歷史證據，V2 是逐項採納的目標；兩者均不自行擴大現行權限。下方目錄樹是責任示意而非完整 Context 清冊，現行領域與待核定能力查 [Domain Map](../../src/contexts/domain-map.md)。

## 現行架構基準

產品演進沿用 0022 架構穩定性複核的生效規則。下表以 2026-12-11 的 `00ceed2` 工作樹重新盤點目前實作及清冊，歷次數值與本輪驗收各自記錄。[0022 複核](architecture-change-v2.md#0022-架構穩定性複核) · [現行架構複核](architecture-change-v2.md#現行架構複核)

| 基準項目 | 數量 | 計數口徑與所有權來源 |
| --- | ---: | --- |
| Bounded Context | 15 | 現行章程及 Domain Map 的 Context 清冊。[Context 清冊](../../src/contexts/domain-map.md#bounded-contexts界限上下文) |
| Domain Module | 46 | `src/contexts/<context>/domain/<module>/` 下有生產 TypeScript 的具名模組。[Domain Module Map](../../src/contexts/domain-map.md#domain-module-map) |
| 具名跨域依賴 | 12 | 以消費檔案與供應 Context 配對去重，和直接匯入登記逐筆相符。Bootstrap 注入及事件接線依各域協作契約核對。[直接匯入登記](../../src/contexts/context-mapping.json) · [執行期協作](../../src/contexts/README.md#具名跨域契約) |
| 框架入口 | 163 | AST 辨識的 101 個 File Route、1 個根路由及 61 個 Server Function 宣告。[路由與操作清冊](operations.md#傳輸入口與意圖的雙向對照) |
| Firestore 根集合所有權 | 58 | 逐域比對集合名稱與唯一所有者，以各 Context 的 `firestore-collections.json` 為準。[集合清冊索引](../../src/contexts/README.md#領域文件閱讀索引) |

本次以 `node tests/architecture/architecture.ts --view` 取出 AST 並與清冊核對。數字供架構變更前後比較。治理依事實所有權、授權、交易與契約相容性判定，機械檢查沿用既有命令。

產品演進從實際業務需求開始。出現可重現的架構問題或新的業務不變量時，才調整受影響的範圍。涉及生效架構時依適用的 V2 遷移與驗收條件處理。日常變更從來源 Context 的公開入口及定向測試開始。[局部產品開發](codex.md#產品任務的局部開發) · [V2 遷移與驗收](architecture-change-v2.md#v2-遷移與驗收矩陣)

全域導覽由 Routes 提供具名連結與 Search Params，Workspace Layout 組合 shadcn 外框，Feature 依登入身分啟用來源查詢。Explore 公開目錄與全域授權清單各使用明確的 Repository 查詢契約，Feed 重用 Tools 的 Repository 公告讀取。 [全域入口與來源](../design/global-resource-views.md#全域入口)

## 治理作用域與業務能力

依 [Domain Map 的七種治理作用域](../../src/contexts/domain-map.md#resource-scope-與-business-capability) 描述操作和查詢所在的資源邊界。來源 Context 為每個具名能力定義適用作用域、資料所有權、授權資格與業務政策。跨作用域清單及統計沿來源契約取得同一權威資料，依當前查閱者的來源資格篩選。

## 原始碼分層

靜態依賴從呼叫者指向公開介面。操作執行時可以呼叫組裝注入的 Adapter。兩個方向由 Port 接合，Context 的 Domain 與 Application 可獨立於 Firebase、LINE 和 TanStack Start 執行。

```text
src/
  app/                 pages, layouts, features, widgets, workflows, feedback, styles
  routes/              page routes, api, functions
  bootstrap/          index.server.ts, operations, events, dependencies
  environments/       server.server.ts, client.browser.ts, required-env.server.ts
  core/               operation, command, query, event, identity,
                      authorization, transaction, resource
  contexts/           account, iam, repository, project, contract,
                      notification, interaction, explore, conversation, automation,
                      content, analytics, schedule, finance, knowledge
  infrastructure/     schema, persistence, messaging/{event-bus,command-bus,message-bus},
                      execution, scheduling, observability, http, integrations/{firebase,line,…}
  shadcn/
  router.tsx
  start.ts
  routeTree.gen.ts
```

[系統與目錄總覽](../architecture/system-architecture-overview.svg) · [現行操作執行流程](../architecture/operation-execution-flow.svg) · [架構圖面索引](../architecture/README.md)

Files 的所有權依 [0023](../decisions/README.md#decision-0023) 歸 Content。Repository 繼續持有資源授權與 Issue 證據關係。既有檔案集合、物件路徑及公開下載協定沿用。

## 靜態依賴

```mermaid
flowchart TD
  R[Page Routes] -->|Props 與連結插槽| P[App Pages]
  R --> F[領域 UI 與應用能力]
  R -->|Loader 具名查詢| RPC
  R -->|導覽與 Outlet 插槽| L[Layouts]
  P --> F
  P --> L
  P --> W[跨域 Widgets]
  P --> A[應用 Workflows]
  L --> W
  L --> A
  L --> F
  W --> A
  W --> F
  A --> F
  L --> UI[基礎 UI · shadcn]
  F --> UI
  F --> RPC[Server Functions]
  F --> CC[Context 公開客戶端契約]
  F --> BC[公開瀏覽器 SDK 介面]
  RPC --> B[Bootstrap]
  HTTP[Server Routes] --> B
  RPC --> CC
  HTTP --> CC
  B --> C[Context 用例與 Port]
  B --> I[Infrastructure]
  B --> E[Environments]
  B --> O[Core]
  I --> C
  I --> E
  I --> O
  C --> O
```

| 匯入方                          | 可使用的公開介面                                                                                                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page Routes                     | App 的具名頁面、Layout、Feature 入口、shadcn、樣式、客戶端契約及其他頁面路由。Loader 可呼叫具名查詢 Server Function。                                                                      |
| App Pages                       | 公開 Layout、Widget、Workflow、Feature、shadcn、客戶端契約及共用呈現工具。                                                                          |
| App Layouts                     | 公開 Layout、Widget、Workflow、Feature、shadcn、客戶端契約及共用呈現工具。                                                                          |
| App Widgets                     | 公開 Widget、Workflow、Feature、客戶端契約、shadcn 及共用呈現工具。                                                                                 |
| App Workflows                   | 公開 Workflow、Feature、客戶端契約、shadcn 及共用呈現工具。                                                                                         |
| App Features                    | 同一 Feature 內部、公開客戶端契約、RPC、shadcn、共用呈現工具及 Firebase Snapshot、LIFF 等公開瀏覽器能力。                                           |
| Server Functions、Server Routes | Bootstrap 操作、Context 傳輸契約、Core、HTTP 機制及具名環境或平台介面。                                                                             |
| Bootstrap                       | Core、Contexts 公開用例及 Port、Infrastructure、Environments。統一授權入口由 index.server.ts 具名匯出，大型操作依實際需求從 operations 子路徑載入。 |
| Infrastructure                  | Core、Context 公開 Port 和現有資料協定、Environments。                                                                                              |
| Contexts                        | Core 及其他 Context 的 contracts/index.ts。同一 Context 的 Application 使用 Domain、Port 與必要契約。                                               |
| Core                            | 同層具名純契約與既有 Valibot 白名單；禁止直接使用時鐘、隨機、計時器等非確定性 API 或網路 I/O。 |
| Environments、shadcn           | 同層模組與各自的外部工具。                                                                                                                          |

具名 Context 公開面由 `contracts/index.ts`（跨域契約）、`contracts/client.ts`（瀏覽器模型）、`contracts/application.ts`（組裝用例）、`contracts/persistence.ts`（Adapter Port、資料模型與不變量）和 `contracts/operations/`（單一用例的傳輸 schema）組成。依實際消費面提供公開檔案。領域事件、活動模型及合約文件格式保留原有具名公開契約。

現有 Feature 表單可使用具名、可安全進入瀏覽器的 Operation Schema，例如 Project 視圖表單。非 Project 的業務工具透過來源 Context 具名契約、Feature 與 Composition 執行；舊 Tools RPC 保留相容轉接與原 Project 待辦入口，不再定義新業務意圖。Workspace Shell 可建立原生 Query Client 並掛載 Provider，Feature 仍持有查詢與異動。[Project 視圖表單](../../src/app/features/project/views/project-view-form.tsx) · [Tools Schema](../../src/routes/functions/tools/native-input.ts) · [Workspace Shell](../../src/app/layouts/workspace/workspace-shell.tsx)

## 領域模組

[Domain Module Map](../../src/contexts/domain-map.md#domain-module-map)按能力、語言及不變量索引各 Context 的模型。Domain 維護純規則及狀態，Application 使用具名 Port 取得事實與提交，Contracts 按實際消費者提供公開型別或 Schema，Bootstrap 接合來源用例及交易。模組目錄、交易與集合的粒度分別由用語、競爭與持久化查詢選擇。

實例包括 Project 的收錄模型與已解析 Item 查詢契約、Repository 的單筆 Issue 與關係圖交易、Contract 的合約基準與固定版本證據。資料整合端使用各來源公開契約。Conversation 依 0022 接管原群聊快照的單一寫入，其他六域的首批責任及現行協作列在決策與 Context Map。[0022](../decisions/README.md#decision-0022) · [Context Map](../../src/contexts/domain-map.md#context-map上下文關係)

### 領域模組的開發基線

Core Foundation 與 A、B 的已交付能力是日常產品開發的基線。依用例選用既有接線。

| 用例需要 | 現行接線與所有權 |
| --- | --- |
| 共用身分、資源參照、分頁與版本 | 透過 [Core 公開契約](../../src/core/README.md#公開入口)沿用 `Principal`、`ResourceRef`、游標與事件形狀。來源 Context 解析實際資源與歸屬，依 IAM 評估操作資格並判定業務政策。 |
| 使用者操作 | 來源 Application 持有具名 Command 或 Query。Routes 驗證傳輸輸入與身分，Bootstrap 綁定可信主體並組裝用例及交易。對外入口沿用 [Operation 契約及清冊](operations.md#傳輸入口與意圖的雙向對照)。 |
| 全域清單、搜尋與 Saved View | Explore 透過 Bootstrap 注入的公開契約組合有界來源讀取。來源依當前觀看者決定可揭露欄位，Explore 回傳續頁與涵蓋狀態，Saved View 套用時重查同一入口。搜尋沿用現行標題查詢。 |
| 事件與通知 | 來源定義已成立的事實，可靠投遞沿用現有事件接線與交易邊界。Notification 持有收件者狀態，依來源當前資格提供明細、計數與派送。Repository 的 `issue.assigned` 是既有接線實例。[事件訂閱](../../src/bootstrap/events/repository-event-bus.server.ts) |
| 頁面、遠端狀態與即時集合 | Router 持有 URL 與 Search Params，Start 接正式入口。Inbox 與 Dashboard 未讀依觀看者及正規化條件共用 Query options，撤權時取消舊讀取並使受影響結果失效。局部即時需求沿用既有 Snapshot、DB Collection 與 Live Query 的訂閱邊界。[TanStack 原生資料流](tanstack.md#原生資料流與生命週期) |

依變更選用既有 `pnpm check:architecture`、`pnpm typecheck` 及來源用例、Emulator 或瀏覽器案例。A、B 的本機證據與正式雲端 **Blocked** 狀態見[讀取成本與上線驗收](../design/global-resource-views.md#a-b-讀取成本與上線驗收)。C、D 依[原定啟用條件](../design/global-resource-views.md#交付順序與啟用條件)推進。Core 擴充、效能重構與新基礎設施須由實測證據及具體用例支持。

## UI 組合與責任

- **基礎 UI 原子化**。`shadcn` 提供按鈕、欄位、對話框等與業務無關的視覺及互動單位。全域主題與 Design Tokens 放在 `app/styles`。
- **領域 UI 語意化**。`app/features/<context>` 按業務能力封裝 UI、查詢、表單與操作。跨邊界透過具名入口使用完整的能力，例如 Repository 的 `WritableRepositoryPicker` 與 `IssueTemplatePicker`。工具和 Rich Menu 各自保有能力入口。
- **跨領域 UI 組合化**。`app/widgets/<capability>` 組合公開的領域元件與應用能力，負責顯示狀態與事件接線。組織洞察用 Analytics 公開模型計算 Repository 與 Project 各自授權後的查詢結果。專案設定透過插槽呈現儲存庫連結。
- **應用流程編排化**。`app/workflows/<journey>` 管理跨域步驟、局部成功後重試及快取協調。合約辨識流程組合辨識、儲存庫選擇、檔案保存與合約登錄。履約工序流程依模板順序建立 Issue 並連結至合約項目，失敗後仍更新兩側查詢。工作區流程協調帳戶存取權限變更後的跨域快取。Workflow 與 Widget 經各領域公開入口取得能力，伺服器用例維護權限及資料不變量。
- 頁面專用的組合可留在 Page，依實際責任抽出 Widget 或 Workflow。共用錯誤呈現工具放在 `app/feedback`。AST 驗收檢查依賴方向及公開匯入路徑。

### 職責與驗收矩陣

| 層級                   | 責任與粒度                                                                                   | 公開契約與組合方式                                                                 | 禁止依賴或責任                                                                        | 驗收                                                                  |
| ---------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Primitive UI           | 通用互動、焦點、視覺狀態與可存取性。組合式原語可保留必要的群組介面。                         | 以 registry 的 props、事件、具名匯出和插槽組合。                                   | App、路由、Context、平台 SDK、業務文案或政策。                                        | 靜態依賴與鍵盤、焦點、窄畫面互動。                                    |
| Domain UI（Feature）   | 以使用者可辨識的操作或讀取能力為單位。相依的草稿、載入、錯誤、操作與快取協議由來源能力管理。 | 依實際呼叫端公開具名領域元件、查詢或用例入口。可注入導航、輔助內容和操作結果回呼。 | 其他 Feature、Widget、Workflow、Page 或 Layout。由來源 Context 判定權限與持久化狀態。 | 公開入口及匯入方向由 AST 檢查。另從正式畫面驗證允許、拒絕與重新讀取。 |
| Composite UI（Widget） | 組合可辨識的領域能力，管理組合畫面所需的顯示狀態與互動接線。                                 | 跨層透過具名入口。可用基礎 UI 提供本組合的容器、標題與互動外框。                   | 領域私有模組、直接 RPC／平台整合、跨領域操作順序及持久化規則。                        | AST 驗證入口及依賴。瀏覽器驗證插槽接線、等待與錯誤。                  |
| Workflow               | 定義跨領域步驟、局部成功與重試識別、查詢協調。可包含只為該流程服務的表單。                   | 以具名函式、Hook 或流程元件公開結果、步驟及回呼。                                  | Widget、Page、Layout、Router、直接 RPC／平台整合或業務不變量。                        | 依賴檢查與正式入口的成功、失敗或重送測試。                            |
| Page                   | 依路由提供的資料、插槽及回呼組成完整畫面。                                                   | 具名頁面檔。需要共用的域內操作透過 Feature。                                       | 路由物件、直接查詢與寫入、跨頁組合的私有實作。                                        | AST 驗證頁面命名、路由依賴與資料呼叫。瀏覽器驗證直連、重載及返回。    |
| Layout                 | 管理共用外框、導航位置、主要內容槽、響應式與焦點。                                           | 具名 Layout、Entry 或 Context。由 Routes 接入 Outlet 與連結。                      | Page、私有跨層入口、直接查詢或寫入。                                                  | AST 驗證入口。瀏覽器驗證 Outlet、鍵盤及桌面與行動導覽。               |
| Page Route             | 管理網址、搜尋參數、存取入口、loader、redirect、導航與錯誤邊界。                             | 依 framework 宣告 Route。透過具名 props、回呼及插槽接入 App。                      | 直接繞過傳輸契約讀寫平台資料，或在路由維護領域表單、快取異動與業務狀態。              | 路由與傳輸依賴檢查、建置路由樹、預覽深層連結及瀏覽器流程。            |

跨領域組合若只依賴一個領域模型，先檢查是否應留在來源 Feature。當一段互動必須同時知道不同領域的識別、權限或異動結果，將接線置於 Widget 或 Page。當互動還要管理先後順序、局部成功或重送，將協調放入 Workflow。依實際消費者開放具名入口，避免為單一視覺元素或單純轉送 props 建立新的跨層契約。

架構檢查掃描生產 TypeScript 的靜態、型別、再匯出及可解析的動態依賴。可存取性、業務語意、重複行為及傳輸拒絕結果需用來源檢查及執行期案例驗證。規則、檢查覆蓋與既有接線見 [UI 架構驗收](ui-architecture-verification.md)。

## 頁面與導航

`app/pages` 按 `account`、`profile`、`project`、`repository`、`workspace` 等旅程及業務資源分組。頁面由 `*-page.tsx` 具名匯出，接收具體資料、操作回呼和連結插槽。`app/layouts` 管理應用程式殼層、側欄、帳戶選單、資源頁框架及 React Context。版型按共用範圍分組，使用具名 Layout、Entry 與 Context 作為公開入口。範圍內 CSS 隨版型維護，全域樣式、主題與 Design Tokens 歸 `app/styles`。基礎 UI 及通用互動歸 `shadcn`。 [版型目錄](../../src/app/layouts/README.md)

只有 `routes` 解析路由參數與 Search Params，執行 Loader、BeforeLoad 與導覽。Loader 可直接使用具名 Server Function。從已宣告的 `Route` 讀取推導資料，使用原生 `Link` 和導航函式建立頁面需要的插槽及回呼。帶 `-` 前綴的相鄰路由輔助模組由 TanStack 掃描略過。AST 驗收檢查呈現層的 Router 匯入、具體 Route ID、頁面命名與遷移後的依賴方向。

## 執行流程

```mermaid
sequenceDiagram
  participant Caller as Browser 或 HTTP client
  participant Entry as Server Function 或 Server Route
  participant Bootstrap as Bootstrap 操作
  participant UseCase as Context 用例
  participant Port as 注入的 Port 實作
  Caller->>Entry: 傳入資料
  Entry->>Entry: 解析共用契約及傳輸專屬欄位
  Entry->>Bootstrap: 取得驗證過的 Principal 並執行操作
  Bootstrap->>UseCase: 傳入 Actor、資源與具體 Port
  UseCase->>UseCase: 判定授權與允許的狀態轉移
  UseCase->>Port: 依用例政策讀寫資料
  Port-->>UseCase: 完成交易或讀取
  UseCase-->>Entry: 業務結果
  Entry-->>Caller: 驗證輸出及映射傳輸協定
```

HTTP 方法、路徑與狀態保留在 Operation Contract 的 metadata。Valibot schema 同時支援 Standard Schema RPC 驗證及 HTTP 輸入輸出校驗。需要維持既有錯誤或 session envelope 的操作使用原 Valibot 解析。OpenAPI 消費者可從同一契約取得 HTTP 路徑、方法、成功狀態及 schema，既有不在契約清冊中的協定沿用原入口。身分來自服務端驗證的 UID。傳輸中的 `subject` 或 `expectedSubject` 保留原有的會話一致性檢查。

Repository 的來源事件及投遞記錄與來源寫入同筆提交。Bootstrap 註冊訂閱，既有 event bus 實作重送與交易確認。跨域持久化協作仍在同筆 Firestore 交易執行，涉及具體交易協作的依賴提供者放在 `bootstrap/dependencies`。例如帳戶刪除先由 Notification 的持久化 Adapter 在來源交易讀取待清理資料，再由同一交易提交刪除。`bootstrap/operations` 即使經交易範圍取得 Firestore 物件，也須透過資料所有者的 Adapter 存取集合及文件。

## 遷移映射

| 原始責任                         | 現行所有者                                                                                                                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| App 路由的元件、殼層與頁面輔助檔 | 具名頁面歸入 `app/pages`，共用殼層歸入 `app/layouts`。路由 ID、Loader、搜尋驗證與導覽由 `routes` 管理。                                                |
| 各 Context 的 UI                 | `app/features/<context>`；用例、業務政策與 Port 仍由 Context 持有。                                                                                    |
| 跨領域 UI 與流程                 | `app/widgets/<capability>` 或 `app/workflows/<journey>`。頁面專用組合可留在 Page。                                                                     |
| Context 與 App 組裝              | `bootstrap/operations`、`bootstrap/events` 或 `bootstrap/dependencies`。                                                                               |
| 入站 Adapter                     | Valibot schema 進入 `contexts/<context>/contracts/operations`，RPC 和 HTTP 分別進入 `routes/functions`、`routes/api`。                                 |
| 出站 Adapter                     | Firebase 讀寫由 `infrastructure/persistence/<context>` 管理；技術事件投遞由 `infrastructure/messaging/event-bus` 管理；跨域交易接線由 Bootstrap 管理。 |
| 外部平台                         | `infrastructure/integrations/<platform>`；工具互動與 Rich Menu 編輯器進入 `app/features`。                                                             |
| 資源、身分、交易和操作協定       | `core/resource`、`core/identity`、`core/transaction`、`core/operation`。                                                                               |

首輪基準採 `5f45069` 工作樹。既有 AST 視圖辨識 735 個生產模組和 1,861 筆依賴引用，`check:architecture`、`typecheck` 和 `lint` 通過。先建立路徑映射與解析匯入，再移動框架入口、抽出頁面、建立 Context 公開入口，最後更新驗收、UI Bundle 與工具入口。目標圖指定的預留能力目錄只放架構指引，新增第一個實際消費者時再放入實作。

前後 AST 視圖辨識到相同的 79 個 File Route ID、1 個根路由、32 組 HTTP 方法與路徑、56 個 Server Functions 和 45 個 Firestore 集合所有權。分別建置 Git 基準與遷移工作樹，兩份 SSR 產物的 56 筆 RPC 識別完全相同。遷移後視圖包含 798 個生產模組和 2,108 筆依賴引用，增加的邊包括拆出的 UI 元件及公開契約轉匯出。

## Runtime 與驗收

- `vite.config.ts` 使用 Start 預設根入口，並以 `^(functions|handlers)$` 排除傳輸實作目錄。透過 `pnpm build` 生成 `src/routeTree.gen.ts`。Start 設定開啟 Import Protection 的 error 模式。CSRF request middleware 繼續套用 RPC。
- 移動 RPC 檔案會改變 Start 預設的正式環境雜湊。設定保留遷移前的來源識別以支援既有客戶端，開發環境沿用 Start 本身的編碼。
- 根層及 src 指引維護共同決策；目錄只在有獨有約束時加入指引。業務使命及術語依來源章程與詞彙，一致性與操作驗收依各域模型及 Port。由[全域文件矩陣](../../src/contexts/README.md#領域文件閱讀索引)進入。
- App 與 Routes 透過各 Context 的具名客戶端或傳輸契約取用模型。跨域 index 的直接消費者逐一登記於 [Context Mapping](../../src/contexts/context-mapping.json)。
- LINE SDK 的直接引用（含型別與轉匯出）由 LINE Integration 擁有。Account 判定主綁定與替代入口的 UID 能否識別同一帳戶，Firestore Adapter 在原交易讀取及提交。
- 全域資源讀取依 [Core 契約所有權](../../src/core/README.md#全域資源契約所有權) 與 [Resource Relationship](../../src/contexts/domain-map.md#resource-relationship) 安置。Explore、Notification 和 Analytics 透過 Bootstrap 注入的來源公開契約讀取；來源負責當前資格及原始事實。衍生索引和分析資料由消費者透過出站 Adapter 管理，啟用依[全域資源驗收矩陣](../design/global-resource-views.md#6-驗收矩陣)。
- Core 的外部匯入只允許既有 `resource/input.ts` 的 Valibot 純驗證。正式 Operation 契約只使用 Standard Schema 的共通形狀，傳輸 Adapter 執行解析。新增准入同時更新 Core 文件、AST 檢查及相應反例。
- `pnpm check:architecture` 驗證目錄結構、指令鏈容量與引用路徑、框架與 Bootstrap 入口、AST 匯入、循環、執行環境及 Firestore 所有權，並比對操作契約清冊。`node tests/architecture/architecture.ts --view` 產生可比對的有向 JSON。
- 依影響範圍選擇獨立驗收能力；完整回歸依 CI 或明確要求執行。驗收範圍與順序見 [pnpm 指南](pnpm.md#分階段與並行驗收)。檢查外部 HTTP 契約時從 [API 路由清冊](../../src/routes/api/README.md) 反查已登記入口。

[原始碼指引](../../src/AGENTS.md) · [操作清冊](operations.md) · [架構檢查](../../tests/architecture/architecture.ts) · [TanStack 版本與驗收](tanstack.md)

群組訊息收集能力的依賴、集合歸屬與驗收條件由[群組訊息治理契約](../design/line-group-message-policy.md#驗收)定義。交付該能力時，架構檢查與隔離環境的生命週期驗收須一併納入。
