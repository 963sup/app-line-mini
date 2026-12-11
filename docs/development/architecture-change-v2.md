# TanStack Start 架構

**狀態：V2 目標架構，逐項採納，非全面生效。** 日常產品開發從[現行架構基準](architecture.md#現行架構基準)開始。本文件的目標規則、圖面與遷移要求僅適用於本次核定的 V2 切片；通過適用驗收並同步生效規範後才成為現行約束。核對採納條件時直接查 [V2 遷移與驗收矩陣](#v2-遷移與驗收矩陣)。開頭目錄樹記錄遷移基準。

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
                      notification, interaction, explore, automation
  infrastructure/     schema, persistence, messaging/{event-bus,command-bus,message-bus},
                      execution, scheduling, observability, http, integrations/{firebase,line,…}
  shadcn/
  router.tsx
  start.ts
  routeTree.gen.ts
```

## 靜態依賴

### 閱讀方式與規範效力

我們正在前往本節定義的 V2 目標架構。下列規範描述目標狀態，不是現行程式依賴清冊或已通過的驗收結果。現行生效規範仍為 [architecture.md](architecture.md)、各層 AGENTS.md 與架構檢查。實作 V2 時 MUST 同步核對並更新受影響的規範與檢查，不得僅依本圖擴大現有匯入權限；遇到衝突 MUST 記錄並解決後再驗收。

- `A --> B`：A 可以依賴 B 的指定公開介面；不表示必須依賴、不表示 Runtime 呼叫順序，也不授權 A 匯入 B 的私有實作。
- `subgraph`：目錄或責任分組；不表示組內任意互相依賴。
- 圖為主要依賴的摘要；下方依賴矩陣與強制規則才是本節的完整跨邊界判定依據。未畫出的邊若已在矩陣明確允許，不構成違規。
- 靜態依賴包含 import、import type、re-export 及可解析的 dynamic import；HTTP 網路請求、事件投遞與依賴注入的 Runtime 呼叫另見「執行流程」。

V2 圖解見 [主要靜態依賴方向](../architecture/hexagonal-architecture-dependency-direction.svg)與 [Context 公開面及注入](../architecture/bounded-context-ports-and-adapters.svg)。

### 整體依賴圖

```mermaid
flowchart TD
  subgraph ROUTES["routes/ · 傳輸入口"]
    PAGE_ROUTE["Page Routes"]
    RPC["functions/ · RPC"]
    HTTP["api/ · HTTP / Webhook"]
  end

  subgraph APP["app/ · UI"]
    COMPOSE["pages / layouts / widgets / workflows"]
    FEATURE["features/"]
  end

  subgraph BOOT["bootstrap/ · 組裝根"]
    OPS["operations/"]
    DEPS["dependencies/"]
    SUBS["events/"]
  end

  subgraph CT["contexts/ · 獨立業務所有權"]
    subgraph A["Context A · 消費者"]
      A_CLIENT["contracts/client.ts"]
      A_OP["contracts/operations/"]
      A_USE["contracts/application.ts"]
      A_PUBLIC["contracts/index.ts / events"]
      A_APP["application/"]
      A_DOMAIN["domain/"]
      A_PORT["application/ports/"]
      A_PUBPORT["contracts/persistence.ts / 具名 Port"]
    end
    subgraph B["Context B · 來源能力"]
      B_PUBLIC["contracts/index.ts"]
      B_USE["contracts/application.ts"]
      B_APP["application/"]
      B_DOMAIN["domain/"]
      B_PORT["application/ports/"]
      B_PUBPORT["contracts/persistence.ts / 具名 Port"]
    end
  end

  subgraph INFRA["infrastructure/ · 技術實作"]
    BROWSER["其他 Browser Adapters"]
    STORE["Persistence Adapters A / B"]
    BUS["messaging/event-bus/"]
    subgraph LINE["integrations/line/"]
      LIFF_ADAPTER["LIFF Browser Adapter"]
      WEBHOOK["Webhook Adapter"]
      LINE_SERVER["LINE Server Adapter"]
    end
  end

  subgraph FOUNDATION["基礎模組"]
    CORE["core/"]
    ENV["environments/"]
    UI["shadcn/"]
  end

  subgraph SDK["外部 SDK 套件"]
    LIFF["@line/liff"]
    BOT["@line/bot-sdk"]
    FIREBASE["Firebase SDK / Admin SDK"]
  end

  PAGE_ROUTE --> COMPOSE
  COMPOSE --> FEATURE
  FEATURE --> UI
  FEATURE --> RPC
  FEATURE --> A_CLIENT
  FEATURE --> LIFF_ADAPTER
  FEATURE --> BROWSER
  RPC --> A_OP
  HTTP --> A_OP
  RPC --> OPS
  HTTP --> OPS
  OPS --> A_USE
  OPS --> DEPS
  OPS --> WEBHOOK
  DEPS --> A_PUBPORT
  DEPS --> B_USE
  DEPS --> STORE
  DEPS --> LINE_SERVER
  SUBS --> A_PUBLIC
  SUBS --> B_USE
  SUBS --> BUS

  A_USE --> A_APP
  A_APP --> A_DOMAIN
  A_APP --> A_PORT
  A_PUBPORT --> A_PORT
  A_APP -->|"已登記的跨域契約"| B_PUBLIC
  B_USE --> B_APP
  B_APP --> B_DOMAIN
  B_APP --> B_PORT
  B_PUBPORT --> B_PORT
  B_APP -->|"Published Language 事件契約"| A_PUBLIC

  STORE --> A_PUBPORT
  STORE --> B_PUBPORT
  LINE_SERVER --> A_PUBPORT
  A_APP --> CORE
  B_APP --> CORE
  DEPS --> CORE
  LINE_SERVER --> ENV
  WEBHOOK --> ENV
  LIFF_ADAPTER --> LIFF
  WEBHOOK --> BOT
  LINE_SERVER --> BOT
  STORE --> FIREBASE
  BROWSER --> FIREBASE
```

A、B 為任意兩個不同 Context 的角色示例，不是新增目錄。圖中 A 消費 B 的同步能力，B 消費 A 發布的事件契約；兩條示例邊不表示任何特定 Context 配對必須同時存在這兩種依賴。若同一配對採用兩個方向，MUST 以實際模組圖驗證無循環，並經 Context Mapping 審查；不得將圖解讀為普遍允許雙向匯入。A_PUBLIC、B_PUBLIC 只代表各自公開且不反向引入 Application 的跨域契約；A/B 的 Application 不得互相直接匯入。其他 Context 依相同規則，各自持有 client、operations、application、persistence 與跨域公開面，按需建立。

圖中的 Persistence Adapters A / B 是多個各自歸屬資料所有者的實作摘要，不是共享資料存取服務。LINE Server Adapter 的 A Port 邊是消費者示例，實際由需要能力的 Context 定義。Webhook 目前由 Route 進入 Bootstrap，再接入 LINE Webhook Adapter；本圖保留這個接線，不要求把驗簽搬到 Route。SDK 節點只表示套件依賴，LINE HTTP API 等網路呼叫另見執行流程。

### 跨邊界依賴矩陣

本矩陣為 V2 的跨邊界允許清單。MUST 依匯入來源及實際解析後的目標路徑判定；除同一責任範圍內合法依賴、必要的外部技術套件及明確記載的例外外，未列出的跨邊界依賴 MUST NOT 新增。允許依賴不代表可任意使用目標目錄中的檔案，仍須遵守公開入口、具體業務政策及 Runtime 限制。

| 匯入來源（相對 src/）                             | 允許的跨邊界依賴                                                                                                                                      |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page Routes（routes/ 的頁面路由）                 | 具名 Page、Layout、Feature；shadcn；樣式；客戶端契約；其他頁面路由；Loader 只呼叫具名查詢 Server Function；改變業務狀態的命令由明確的使用者操作觸發。 |
| app/pages/                                        | 公開 Layout、Widget、Workflow、Feature、shadcn、客戶端契約、共用呈現工具。                                                                            |
| app/layouts/                                      | 公開 Layout、Widget、Workflow、Feature、shadcn、客戶端契約、共用呈現工具。                                                                            |
| app/widgets/                                      | 公開 Widget、Workflow、Feature、shadcn、客戶端契約、共用呈現工具。                                                                                    |
| app/workflows/                                    | 公開 Workflow、Feature、shadcn、客戶端契約、共用呈現工具。                                                                                            |
| app/features/                                     | 同一 Feature 內部；公開客戶端契約；具名 Server Function；shadcn；共用呈現工具；具名公開 Browser Adapter（含 Firebase Snapshot、LIFF）。               |
| routes/functions/                                 | Bootstrap 公開操作；Context 操作傳輸契約及必要客戶端契約；Core；HTTP 機制；傳輸所需的具名環境或平台介面。                                             |
| routes/api/                                       | 同上服務端傳輸能力；Webhook handler 依現有 Route → Bootstrap → Webhook Adapter 接線，只有明確登記的傳輸驗簽介面才可由 Route 直接使用。                |
| bootstrap/                                        | Context 公開用例、公開 Port 與必要契約；Infrastructure 公開 Server Adapter；Core；Environments。                                                      |
| contexts/（Domain、Application、Port、Contracts） | 依下方 Context 構件矩陣；跨域只允許來源 Context 的 contracts/index.ts 或明確登記的具名跨域契約。                                                      |
| infrastructure/（一般技術實作）                   | Core；Context 公開 Port、既有資料協定；Environments；必要的本層技術模組。                                                                             |
| LINE Server Adapter                               | Context 公開 Port 與必要資料契約；Core 通用機制；具名服務端環境、HTTP 及必要 LINE 技術模組；Bot SDK 或官方 HTTP API。                                 |
| LINE Webhook Adapter                              | 具名服務端環境；必要公開事件契約；驗簽、HTTP 與 LINE SDK 技術模組。                                                                                   |
| LINE Browser Adapter                              | LIFF SDK；必要 Web API；瀏覽器安全的公開契約、公開環境與具名共用 LINE 技術介面。                                                                      |
| core/                                             | 同層模組及必要外部通用工具。                                                                                                                          |
| environments/、shadcn/                            | 各自同層模組及各自必要的外部工具。                                                                                                                    |

共用呈現工具指既有 app/feedback、app/styles 及具名呈現工具，不是任意 app/ 私有實作。框架根入口 router.tsx、start.ts、生成的 routeTree.gen.ts 與測試替身維持現有專屬規則，不由本矩陣推導新的例外。

### Context 公開契約與依賴反轉

| 公開入口（contexts/&lt;context&gt;/contracts/） | 指定消費者                                                | 責任                                        |
| ----------------------------------------------- | --------------------------------------------------------- | ------------------------------------------- |
| index.ts                                        | 其他 Context                                              | 跨域契約                                    |
| client.ts                                       | Browser / App；必要的傳輸映射；明確指定的 Browser Adapter | 瀏覽器安全模型                              |
| application.ts                                  | Bootstrap                                                 | 具名用例與組裝契約                          |
| persistence.ts                                  | Infrastructure；Bootstrap 組裝                            | Adapter Port、資料模型與不變量              |
| operations/                                     | RPC、HTTP                                                 | 單一用例的傳輸 schema 與 metadata           |
| 其他既有具名契約                                | 已登記的指定消費者                                        | 領域事件、活動模型、合約文件格式或必要 Port |

- **MUST** Domain 維護業務不變量；Application 依 Domain、需要的 Port 與必要契約執行用例。Port 由需要能力的 Context 定義；Adapter 實作 Port，Bootstrap 注入 Adapter。
- **MUST NOT** Domain 或 Application 匯入 App、Routes、Bootstrap、Infrastructure、LINE SDK、Firebase SDK 或 TanStack；Domain 不反向依賴 Application。
- **MUST NOT** 將 Adapter、SDK Client 或服務端憑證透過公開契約、型別或轉匯出外洩至不合法的消費者。公開契約僅匯出實際消費者需要的內容；不要求每個 Context 都建立所有公開入口。
- **MUST** Bootstrap 僅組裝用例、依賴、事件訂閱及交易範圍。統一授權入口由 index.server.ts 具名匯出，大型操作依實際需求從 operations 子路徑載入。業務授權、狀態轉移與不變量由來源 Context 判定；Core 僅提供通用機制。
- **MUST NOT** 透過間接匯入、轉匯出或型別匯入規避所有權及 Runtime 限制；不得新增循環依賴。Infrastructure 不得反向匯入 App、Routes 或 Bootstrap。

### Context 內部構件與跨域協作

[Domain Module Map](../../src/contexts/domain-map.md#domain-module-map)記錄現行模組及候選設計。模組的角色依業務事實及交易競爭決定；部署圖、傳輸路徑與 Firestore 集合沿各自的既有治理。候選模組對資料或依賴的接管仍需另行決策並逐項採納。

依 [Context 共同規則](../../src/contexts/AGENTS.md)、[具名跨域契約](../../src/contexts/README.md#具名跨域契約) 及各 Context 章程判定業務所有權。構件位置沿用既有 domain/、application/{commands,queries,event-handlers,ports/{in,out}}、contracts/，不另造跨域層。

| 構件                                      | 允許依賴                                                         | 禁止依賴                                         |
| ----------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------ |
| Domain                                    | 自身 Domain、Core 純機制、必要且已登記的純業務契約               | Application、I/O Port 實作、外部 SDK             |
| Application                               | 自身 Domain、Port、必要契約、Core、已登記的其他 Context 公開契約 | 其他 Context 私有實作、Infrastructure、Bootstrap |
| Port                                      | 自身必要 Domain 型別、資料契約、Core、已登記的跨域純契約         | Adapter 實作、呼叫端用例、技術 SDK               |
| contracts/index.ts、contracts/events/     | 純公開型別、整合事件、必要的純業務模型與接口                     | 私有用例實作、Adapter、特權環境                  |
| contracts/client.ts                       | Browser-safe 型別、Schema、必要純模型                            | 服務端用例、特權模組                             |
| contracts/operations/                     | 輸入輸出 Schema、Operation metadata、必要純契約                  | 用例實作、Adapter、特權環境                      |
| contracts/application.ts                  | 自身具名 Application 用例與必要契約                              | Bootstrap、Infrastructure                        |
| contracts/persistence.ts 或具名 Port 契約 | 自身 Port、必要資料模型與不變量                                  | Adapter 實作、Bootstrap                          |

跨域接口應由來源能力公開、或由消費者定義所需 Port，再由 Bootstrap 注入來源能力的公開實作。兩者不衝突：消費者定義需求，來源 Context 定義所提供能力與資料語意。

| 模式           | 靜態依賴                                                                                                | Runtime 接線                                                        | 適用情境                           |
| -------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------- |
| 純契約消費     | A → B/contracts/index.ts 或登記的具名契約                                                               | 使用 B 公開型別、純政策或資料語意                                   | 帳戶類型、資源引用、版本化事實     |
| 同步查詢或命令 | A/Application → A/Port；Bootstrap → A 公開 Port、B/contracts/application.ts；必要時 A → B 公開契約      | Bootstrap 注入 B 的公開用例或具名協作 Adapter；A 透過 Port 呼叫 B   | 需立即取得來源事實、授權或操作結果 |
| 整合事件       | B/Event Handler → A/contracts/index.ts（或具名事件契約）；Bootstrap → A 事件契約、B 公開用例、Event Bus | A 發布整合事件，Bus 依 Bootstrap 訂閱接線投遞 B；B 自行判定業務效果 | 狀態變更通知、衍生索引             |
| 同交易協作     | Bootstrap/dependencies → A/B 公開 Port 與具名用例、各自資料 Adapter、交易機制                           | A/B 依各自政策與 Port 使用同一交易範圍                              | 必須原子維護的跨域不變量           |
| UI 跨域組合    | Widget / Workflow → 各 Feature 公開入口                                                                 | 各 Feature 呼叫各自用例                                             | 畫面組合、跨域操作步驟與快取協調   |

- **MUST** 跨域關係先確定來源事實所有者、消費者、公開契約、方向、授權、一致性與失敗語意；依 Context Mapping 登記，不得由 A/B 示例推導任意新邊。
- **MUST NOT** A 直接匯入 B 私有 Domain、Application、Port、persistence 實作或資料集合；不得藉 Core、共用 barrel 或 Bootstrap 轉移業務所有權。
- **MUST** 同步跨域命令由目標 Context 判定自己的授權、不變量與狀態轉移。查詢不得以來源事實或快取替代當下應做的授權。
- **MUST** Domain Event 在來源 Context 內部維護，跨域使用明確 Published Language 整合事件；事件發布者不得依賴訂閱者。需要可靠投遞時以來源狀態與投遞紀錄原子提交、訂閱端冪等處理。
- **MUST** 強一致需求才使用跨域交易；交易內由各資料所有者的 Adapter 讀寫，禁止直接存取他域集合。外部 LINE 呼叫不得置於可重試的 Firestore transaction callback。
- **MUST NOT** 新增靜態循環；跨域事件的 Runtime 反向流動不等於靜態反向匯入。另檢查事件回授循環及重送效果，不以 import 無環代替 Runtime 驗收。

現行具名案例：Repository → Account 查核所有者及版本；Account × IAM 同交易維護有效 Owner；Repository 發布 IssueClosed，Notification 消費事件並依 Interaction 綁定與來源授權決定通知。這些案例依既有具名跨域契約實作，不另外授權所有 Context 相互呼叫。

### LINE 整合與執行環境約束

LINE 是外部平台，不是獨立 Bounded Context。沿用 @line/bot-sdk、@line/liff、既有 HTTP API 與 infrastructure/integrations/line/{authentication,config,liff,login,messaging,mini-app}。不新增 SDK、巨型 LineService 或逐一轉送所有 SDK 方法的 Wrapper。

| 責任               | 合法接線方式（依具名入口及業務政策）                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 服務端業務操作     | RPC / HTTP、Webhook、事件訂閱、排程或背景工作進入 Bootstrap 已組裝的 Context 用例或 Handler；用例透過注入 Port 使用 LINE Server Adapter。                             |
| Webhook            | routes/api/ → Bootstrap 既有 Webhook 操作 → LINE Webhook Adapter 驗簽與解析；成功後才分派事件或持久收件。                                                             |
| 純 LIFF 瀏覽器操作 | App Feature 使用公開 Browser Adapter；不經 RPC 或 Bootstrap。                                                                                                         |
| LINE 身分驗證      | Browser 提供憑證；服務端驗證，Account 持有帳戶映射政策，Firebase Authentication / 既有 Session 機制建立可信 Principal，IAM 依 Principal 授權；保留現有 Session 接線。 |
| Firebase 受控直連  | 保留既有明確授權的 Snapshot、Storage 等例外；不因 V2 擴大直連範圍。                                                                                                   |

- **MUST** 正式程式對 LINE SDK 的直接匯入集中於 LINE Integration。瀏覽器側使用 LIFF SDK；Bot SDK 在 LINE 瀏覽器模組中僅允許既有型別引用，不得產生 Bot SDK 的 Runtime 依賴。
- **MUST** Browser 可達模組不得匯入特權 Server Adapter、服務端環境或憑證；唯一明確登記的 SDK 型別引用不等同 Runtime 依賴，仍須遵守所有權與公開面。Server Functions 的框架 RPC 轉換是傳輸邊界，不允許 Browser Bundle 包含其服務端實作。以 Import Protection、AST 及正式 Bundle 驗證，不單靠副檔名。
- **MUST NOT** Page、Layout、Widget、Workflow 直接呼叫 RPC 或平台 Adapter 以繞過 Feature；Feature 不得匯入其他 Feature 的私有或公開實作，跨域組合交由 Widget、Workflow 或 Page。
- **MUST NOT** 以 LIFF 原生操作、Webhook 驗簽成功或瀏覽器回報取代 Context 的業務授權。多個傳輸入口共用同一業務用例與 Operation Contract；平台原生 Webhook 保留其協定。
- **MUST** 實作前定位實際消費者、所有者、公開入口及執行環境；實作後以 pnpm check:architecture、受影響的 Runtime 測試及必要的正式 Build / Bundle 檢查驗收。具體 LINE 驗收見本文件「機械化驗收規則」。

## UI 組合與責任

- **基礎 UI 原子化**。`shadcn` 提供按鈕、欄位、對話框等與業務無關的視覺及互動單位。全域主題與 Design Tokens 放在 `app/styles`。
- **領域 UI 語意化**。`app/features/<context>` 按業務能力封裝 UI、查詢、表單與操作。跨邊界透過具名入口使用完整的能力，例如 Repository 的 `WritableRepositoryPicker` 與 `IssueTemplatePicker`。工具和 Rich Menu 各自保有能力入口。
- **跨領域 UI 組合化**。`app/widgets/<capability>` 組合公開的領域元件與應用能力，負責顯示狀態與事件接線。組織洞察使用 Repository 與 Project 各自授權後的查詢結果。專案設定透過插槽呈現儲存庫連結。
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

跨領域組合若只依賴一個領域模型，先檢查是否應留在來源 Feature。當一段互動必須同時知道不同領域的識別、權限或異動結果，將接線置於 Widget 或 Page。畫面步驟、部分成功的呈現與重試操作歸 UI Workflow（`app/workflows`）。跨入口都須成立的業務流程（Business Process）歸 `contexts/<context>/application`，由用例套用領域規則，決定是否允許狀態轉移及重送後的業務結果。依實際消費者開放具名入口，避免為單一視覺元素或單純轉送 props 建立新的跨層契約。

架構檢查掃描生產 TypeScript 的靜態、型別、再匯出及可解析的動態依賴。可存取性、業務語意、重複行為及傳輸拒絕結果需用來源檢查及執行期案例驗證。規則、檢查覆蓋與既有接線見 [UI 架構驗收](ui-architecture-verification.md)。

## 頁面與導航

`app/pages` 按 `account`、`profile`、`project`、`repository`、`workspace` 等旅程及業務資源分組。頁面由 `*-page.tsx` 具名匯出，接收具體資料、操作回呼和連結插槽。`app/layouts` 管理應用程式殼層、側欄、帳戶選單、資源頁框架及 React Context。版型按共用範圍分組，使用具名 Layout、Entry 與 Context 作為公開入口。範圍內 CSS 隨版型維護，全域樣式、主題與 Design Tokens 歸 `app/styles`。基礎 UI 及通用互動歸 `shadcn`。 [版型目錄](../../src/app/layouts/README.md)

只有 `routes` 解析路由參數與 Search Params，執行 Loader、BeforeLoad 與導覽。Loader 的資料存取依[跨邊界依賴矩陣](#跨邊界依賴矩陣)的 Page Routes 列。預載或重新驗證頁面時可以再次取得待辦清單；將待辦結案須由使用者觸發。從已宣告的 `Route` 讀取推導資料，使用原生 `Link` 和導航函式建立頁面需要的插槽及回呼。帶 `-` 前綴的相鄰路由輔助模組由 TanStack 掃描略過。AST 驗收檢查呈現層的 Router 匯入、具體 Route ID、頁面命名與遷移後的依賴方向。

## 執行流程

下圖為服務端路徑。允許瀏覽器直連的 Firestore 或 Storage 操作由 Firebase Security Rules 授權。服務端使用 Admin SDK 時由 Context 用例授權。同一動作若開放兩種入口，對相同身分與資源狀態應得到相同的授權結果。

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

需要可靠投遞的操作，驗收時應能觀察到交易回滾後來源寫入與投遞紀錄均未生效、提交後中斷可從待投遞紀錄接續、並發重送同一事件只提交一次本地效果。若外部已接受但回應遺失，重試須沿用接收端支援的冪等鍵，或先查明投遞結果。結果無法判定時保留待核對狀態。

### Context A 與 Context B 執行流程

以下為跨域 Runtime 示例；箭頭是呼叫與事件投遞，不是 import。以既有具名跨域契約選擇最簡單且符合一致性要求的模式。

```mermaid
sequenceDiagram
  participant T as RPC / HTTP / Job / Event
  participant O as Bootstrap
  participant A as Context A Application
  participant P as A Port (已注入)
  participant B as Context B 公開用例
  participant S as B Persistence Port 實作
  T->>O: 具名操作與可信執行上下文
  O->>A: Actor、輸入、依賴與交易範圍
  A->>P: 請求 B 的來源事實或能力
  P->>B: 呼叫已組裝的公開用例
  B->>B: 來源授權及不變量（依契約）
  B->>S: 依來源政策存取資料
  S-->>B: 結果
  B-->>P: 公開契約結果
  P-->>A: 映射結果
  A->>A: A 自身政策與狀態轉移
  A-->>O: 業務結果
  O-->>T: 執行結果
```

若需同一交易維護 A/B 不變量，Bootstrap 注入相同交易範圍，各資料所有者 Adapter 分別讀寫；任何必要步驟失敗則回滾。同步查詢不一律需要交易。

```mermaid
sequenceDiagram
  participant A as Context A Application
  participant AP as A Persistence / Event Port
  participant BUS as Event Bus
  participant H as Context B Event Handler (已註冊)
  participant BP as B Persistence Port
  Note over BUS,H: Bootstrap 組裝與註冊訂閱
  A->>AP: 來源狀態與整合事件投遞紀錄
  AP-->>A: 同交易提交
  AP->>BUS: 提交後可靠投遞
  BUS->>H: A 公開事件契約
  H->>H: 去重、授權與 B 業務政策
  H->>BP: 原子提交 B 本地效果與處理紀錄
  BP-->>H: 提交結果
  H-->>BUS: 確認或依協定重送
```

A 不匯入 B Handler，事件契約由 A 擁有。實際事件發布與接續由既有 Event Bus 實作，不要求 Persistence Adapter 直接負責網路投遞。

### LINE 服務端主動操作

```mermaid
sequenceDiagram
  participant Caller as App Feature / HTTP Client / Job / Event
  participant Entry as RPC / HTTP / 具名工作入口
  participant B as Bootstrap
  participant C as Context Application
  participant A as LINE Adapter (注入 Port)
  participant L as LINE Platform
  Caller->>Entry: 輸入操作資料
  Entry->>B: 已驗證 Principal 或具名系統執行上下文與契約
  B->>C: Actor、資料、注入 Port
  C->>C: 授權及業務不變量
  C->>A: 呼叫 Context-owned Port
  A->>L: Bot SDK 或 HTTP API
  L-->>A: 平台結果
  A-->>C: 映射結果
  C-->>Entry: 業務結果
  Entry-->>Caller: 傳輸結果
```

Push、Reply、Rich Menu、群組管理及 Service Message 等依業務用途進入對應 Context。即時 Reply 使用 Webhook 的回覆條件與 Reply Token；Push 使用通知資格、投遞紀錄及 API 支援的 retry key；Service Message 使用 MINI App 服務通知憑證及協定。分別記錄業務事件、即時回覆及主動派送結果，不套用同一重試政策；批次回覆失敗應可診斷且不阻斷其他可處理事件。不可回滾的外部副作用不得置於可能重試的 Firestore 交易 callback；需要可靠投遞時使用既有交易投遞紀錄與重試機制，依接收端支援的冪等鍵或結果核對策略處理不確定結果。

### LINE 身分驗證

目標是保留既有登入與 Session 協定並清楚分離可信身分、帳戶映射、Firebase Token 與應用程式授權；不是新增 IAM Session 用例或第二套登入流程。

```mermaid
sequenceDiagram
  participant U as Browser / LIFF
  participant E as Token Exchange Entry
  participant B as Bootstrap
  participant V as LINE Verification Adapter
  participant A as Account Identity 公開能力
  participant F as Firebase Auth Adapter
  participant S as 既有 Firebase Session Entry
  participant I as IAM Authorization
  U->>E: LINE ID Token
  E->>B: 解析輸入及請求來源
  B->>V: 驗證憑證及允許的 Channel audience
  V-->>B: 已驗證外部身分
  B->>A: 解析有效註冊帳戶及既有 UID
  A-->>B: 帳戶映射結果
  B->>F: 依有效映射取得 Firebase Custom Token
  F-->>E: Custom Token（經組裝操作回傳）
  E-->>U: Custom Token
  U->>F: Firebase Client 登入並取得 Firebase ID Token
  U->>S: 依既有協定提交 Firebase ID Token
  S->>F: 驗證 Firebase 憑證及有效帳戶
  F-->>S: 可信身分 / Session 結果
  S-->>U: 既有 Session 回應
  U->>I: 後續資源操作（經正式入口與用例）
  I-->>U: 依可信 Principal 授權的操作結果
```

圖為協定階段摘要；Firebase Client 與 Admin 是不同執行環境的 Adapter，Browser 不得直接匯入 Admin。IAM 的授權經正式服務端入口，不是瀏覽器直連 IAM Application。既有 [Token Exchange](../../src/bootstrap/operations/line-identity/line-firebase-token.server.ts)、[Account Identity](../../src/bootstrap/operations/account/line-identity.server.ts) 與 [Firebase Session](../../src/bootstrap/operations/account/identity/firebase-session.server.ts) 為遷移基準。實作時將業務映射與有效帳戶政策保留於 Account，技術驗證及憑證核發留於 Adapter，Bootstrap 負責組裝；是否需要新 Port 依實際消費者判定。不得把 Custom Token 當作 Firebase ID Token 或 Session Cookie。

不得信任瀏覽器提供的 userId、Profile 或解碼後的 ID Token。服務端依登入協定驗證簽章或官方驗證結果、issuer、audience/channel ID、有效期及適用的 nonce/state/PKCE；未通過不得建立會話。既有 Firebase UID 不因登入入口改變而重新建立；跨 Channel 身分關聯須核對 Provider 歸屬及既有映射，不推定不同 Provider 的 userId 等價。保持現有登入及註冊流程、請求來源檢查、回應格式與 Session 撤銷政策。保留 MINI App 原始目的地，初始化及登入後依既有路由接續。

### LIFF 瀏覽器原生操作

```mermaid
sequenceDiagram
  participant F as App Feature
  participant A as LINE Browser Adapter
  participant S as LIFF SDK
  participant L as LINE Client
  F->>A: 發起平台操作
  A->>S: 初始化、檢查環境與能力
  S->>L: 執行原生互動
  L-->>S: 結果或取消
  S-->>A: 平台結果
  A-->>F: 映射結果
```

QR Code、分享、開關視窗、永久連結、裝置環境及合法的 LIFF 訊息互動可直接使用公開 Browser Adapter，不經 Server Function、Server Route、Bootstrap 或 Context Application。依登入狀態、scope、LINE Client 與 API availability 判斷可用性，處理取消、拒絕與不支援。若結果需要保存或變更業務狀態，另發起具名服務端操作；瀏覽器回報不可作為可信授權或業務完成證據。GPS、相機等 Web API 不等同 LINE SDK。

### LINE Webhook 接收

```mermaid
sequenceDiagram
  participant L as LINE Platform
  participant R as Server Route
  participant W as LINE Webhook Inbound Adapter
  participant B as Bootstrap
  participant C as Context Application
  participant P as Persistence / Event Port
  L->>R: HTTP Request (raw body)
  R->>B: 傳入原始 Request
  B->>W: 原始 body 與 Signature
  W->>W: 驗簽、解析、轉換
  alt 驗簽失敗
    W-->>B: 拒絕，不分派
    B-->>R: 驗簽失敗
    R-->>L: 非成功回應
  else 驗簽成功
    W-->>B: 已驗證事件
    B->>B: 依事件類型接線
    B->>C: 事件與注入 Port
    C->>P: 去重、業務狀態與可靠接收紀錄
    P-->>C: 提交結果
    C-->>B: 接收結果
    B-->>R: 依協定回傳
    R-->>L: 依協定確認
  end
```

Webhook 為 Inbound Adapter。使用原始 request body 與服務端 Channel Secret 驗證簽章，驗簽前不得分派事件；不得以重新序列化的 JSON 取代原始 body。驗簽成功不等同使用者取得業務操作權限。依事件來源、群組治理契約及來源 Context 政策決定處理方式。依目的地與 webhookEventId 等穩定 LINE 事件識別組合去重（以實際事件契約為準），處理重送、並發、未知事件與提交失敗；接收確認須與可靠接收策略一致，不因回應成功而遺失尚未持久化的必要工作。

#### M03 批次處理的提交順序

同批事件可以分次提交。重構[接收器](../../src/infrastructure/integrations/line/messaging/webhook/receive.server.ts)時，以下三個可觀察結果須繼續成立。

| 事件與失敗位置                           | 重送前後須成立的結果                                                                                 | 對應的 Emulator 案例                                                                                                                             |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| A 群離群，B 群附件處理失敗               | 驗簽成功後先提交 A 群離群。即使 B 群失敗或整批重送，A 群的離群時間仍保留。錯誤簽章不會寫入離群紀錄。 | [離群先於同批解析](https://github.com/963sup/app-line-mini/blob/507d4bafbbde3a2acf486bc407ddde99613c94f8/tests/integration/webhook.test.ts#L490) |
| `lineJobs` 已提交，Conversation 隨後失敗 | 工作留在原處。重送同一事件時 Conversation 再次執行，工作 ID 與數量維持第一次提交的結果。             | [已收件後重入交談](https://github.com/963sup/app-line-mini/blob/507d4bafbbde3a2acf486bc407ddde99613c94f8/tests/integration/webhook.test.ts#L463) |
| 群組識別指令與另一群附件同批抵達         | 依序完成來源收集、群組識別、附件解析。解析失敗前已完成識別，重送後仍只有一筆查核紀錄。               | [查核與解析順序](https://github.com/963sup/app-line-mini/blob/507d4bafbbde3a2acf486bc407ddde99613c94f8/tests/integration/webhook.test.ts#L522)   |

### LINE 能力族群與路徑分類

下表為能力族群的目標路徑及建議責任，不表示全部已實作。具體方法、權限、平台限制及覆蓋率以 [LINE 整合清冊](../../src/infrastructure/integrations/line/README.md) 與 [LINE 開發指引](line.md) 為準。

| 能力                                                                                                                               | 執行路徑                                  | 業務所有者或消費者                                 |
| ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | -------------------------------------------------- |
| Reply、Push、Multicast、Narrowcast、Broadcast、載入動畫、已讀                                                                      | Server                                    | Notification / Interaction，依用例                 |
| Text、Sticker、Image、Video、Audio、Location、Flex、Template、Quick Reply、Imagemap 與 Actions                                     | Server 或 LIFF 原生（依 API）             | 訊息來源 Context / Feature                         |
| 訊息附件、內容預覽、訊息格式驗證                                                                                                   | Server                                    | Interaction 或實際消費 Context                     |
| Webhook Message、Unsend、Follow、Unfollow、Join、Leave、Member Joined/Left、Postback、Video Play Complete、Beacon、Account Link 等 | Inbound                                   | Interaction，依事件契約分派                        |
| User Profile、Friendship、好友清單                                                                                                 | Server / Browser（依 API）                | Account / Interaction                              |
| Group、Room、成員摘要與管理                                                                                                        | Server                                    | Interaction                                        |
| Rich Menu、圖片、Alias、使用者綁定                                                                                                 | Server；編輯 UI 在 Feature                | Interaction                                        |
| Audience、Insight、Quota、Bot 資料、Webhook Endpoint 管理                                                                          | Server                                    | 實際消費 Context；純平台配置由 Infrastructure 管理 |
| Channel Access Token 管理                                                                                                          | Server                                    | Infrastructure，憑證不進入 Browser                 |
| LINE Login、OAuth/OIDC、ID Token、Account Link、Firebase 身分映射                                                                  | Browser + Server / Inbound（依協定）      | Account；IAM 管理授權                              |
| LIFF init、ready、環境、版本、語言、Context、能力檢查、登入狀態、scope 與 permission                                               | Browser                                   | 公開 Browser Adapter / 消費 Feature                |
| LIFF getProfile、getFriendship、Token 取得                                                                                         | Browser；可信身分須 Server 驗證           | Account / Interaction                              |
| LIFF sendMessages、shareTargetPicker、scanCodeV2、openWindow、closeWindow、permanentLink、捷徑、Plugin                             | Browser                                   | 消費 Feature                                       |
| MINI App Service Message、Service Notification Token                                                                               | Server；必要 Token 取得依官方流程         | Notification                                       |
| MINI App 同意、探索、認證、平台限定功能                                                                                            | Browser / 平台配置 / Server（依官方協定） | 實際消費 Feature / Context                         |
| GPS、相機、檔案、Clipboard 等 Web API                                                                                              | Browser（非 LINE SDK）                    | 實際消費 Feature / Context                         |

### 機械化驗收規則

以下規則為 V2 新增驗收目標，應納入既有 `pnpm check:architecture`、正式 Build、適用 Runtime 測試及必要回歸；不得將文件新增視為檢查已實作或測試已通過。

| 規則                   | 驗收方式與通過條件                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| SDK Ownership          | AST 掃描正式程式的靜態、型別、再匯出及可解析動態匯入；LINE SDK 僅由 LINE Integration 直接匯入；測試替身另行明確限定。                   |
| Dependency Inversion   | AST 檢查 Context 不依賴 LINE Infrastructure、Adapter 使用公開 Port；來源審查及行為測試驗證 Bootstrap 只組裝而不持有業務政策。           |
| Cross-context Boundary | AST 核對跨域匯入白名單、指定消費者、轉匯出與循環；同步用例、跨域授權、事件訂閱、重送及交易回滾另以 Runtime 測試驗證。                   |
| Runtime Isolation      | Import Protection、AST 與正式 Browser Bundle 驗證瀏覽器不可達 Server Adapter。                                                          |
| Secret Isolation       | 檢查 Browser Bundle、公開環境欄位與傳輸輸出不含 Channel Secret、服務端 Channel Access Token 或 Admin 憑證；測試不得輸出真實憑證。       |
| Business Authorization | 正式操作入口的允許、拒絕與資源狀態測試；RPC/HTTP 共用用例政策，受控 Firebase 直連若存在同一操作則驗證授權、資料不變量及狀態轉移等價性。 |
| Webhook Verification   | 原始 body 正確簽章可分派；缺少或錯誤簽章、變造 body 不得執行用例或寫入。                                                                |
| Identity Verification  | 無效、過期、錯誤 audience 或不符合協定的憑證不得建立 Session；有效既有帳戶登入保持 UID，測試跨 Provider 不誤合併。                      |
| Idempotency            | 重複及並發事件、交易回滾、提交後中斷、外部回應遺失測試；同一事件不得重複提交本地業務效果。                                              |
| Contract Consistency   | 操作清冊核對 RPC/HTTP 共用契約及輸入輸出驗證；Webhook 保留平台原生協定。                                                                |
| Core Isolation         | AST 檢查 Core 不匯入 LINE SDK / Integration；來源檢查 Core 不承擔具體平台政策。                                                         |
| Browser Capability     | LIFF mock 與瀏覽器測試環境、權限、取消、不支援及失敗；純原生互動不產生不必要的業務 RPC。                                                |
| Real LINE Acceptance   | 在受控測試 Channel 與實際 LINE Client 驗證適用能力；模擬測試不能替代真實平台驗收。                                                      |

依能力建立 SDK → Adapter → Context/Feature → 正式入口 → 驗收案例的可追溯清冊，區分未接入、已接入、已消費、已測試及真實平台已驗收；不為追求 SDK 全覆蓋而新增無實際需求的 Adapter。

## 遷移映射

### V2 遷移與驗收矩陣

0022 七個 Context 的來源對照、交接與接線狀態見[職責移交映射](../../src/contexts/responsibility-transfer.md)。

以下以 [`507d4ba`](https://github.com/963sup/app-line-mini/commit/507d4bafbbde3a2acf486bc407ddde99613c94f8) 為遷移前基準。各列的結果只涵蓋列出的入口與證據。遷移後應在對應列記錄實作提交、驗收命令或案例，以及實際結果。

| ID  | 適用入口與基準差異                                                                                                                                                                     | 通過條件                                                                                                                               | 證據與狀態                                                                                                                                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| M01 | [Token Exchange](../../src/bootstrap/operations/line-identity/line-firebase-token.server.ts) 由 Bootstrap 接入 Verifier 與帳戶映射。                                                   | 技術 Adapter 驗證憑證，Account 判定有效帳戶及 UID。無效憑證拒絕，合法既有帳戶沿用原 UID。                                              | [LINE 身分案例](../../tests/firebase/line-identity.spec.ts)已由 Emulator 重驗既有 UID、雙 UID 衝突與並行註冊。                                 |
| M02 | [Webhook 操作](../../src/bootstrap/operations/line-messaging/line-webhook.server.ts)與 [worker](../../src/bootstrap/operations/line-messaging/line-worker.server.ts) 組裝 Bot Client。 | 逐一核對消費者。業務資格及效果由來源 Context 決定，技術派送由注入的 Adapter 執行。Reply 和 Push 依各自協定處理失敗。                   | [LINE 能力清冊](../../src/infrastructure/integrations/line/README.md)與 [worker 案例](../../tests/integration/worker.test.ts)。本地收件、派送及 worker 的證據見下方。 |
| M03 | [Webhook 路由](../../src/routes/api/line/webhook/route.ts)經 Bootstrap 分派，收件與業務處理可分次提交。                                                                                | 保留原始本文驗簽、去重及[批次提交順序](#m03-批次處理的提交順序)。接線異動後重跑三個失敗情境。                                          | [Webhook 整合套件](../../tests/integration/webhook.test.ts)。基準及遷移後的重送與失敗結果見下方。                                                               |
| M04 | [Token Exchange](../../src/routes/api/firebase-token/route.ts) 與 [Firebase Session](../../src/routes/api/firebase-session/route.ts) 使用不同憑證。                                    | 保留既有請求與回應、UID 及撤銷語意。兩個入口各自拒絕錯誤的憑證，跨 Provider 不誤合併。                                                 | [登入與 Session 協定](#line-身分驗證)、[身分驗收](../../tests/firebase/line-identity.spec.ts)。已驗證混用憑證回傳 401，沒有簽發 Custom Token 或 Session Cookie。                 |
| M05 | LINE 與跨域規則分屬靜態、執行期與平台檢查。                                                                                                                                            | 依下表逐項核銷受影響的能力。                                                                                                           | 各項獨立記錄。                                                                                                                              |
| M06 | 我們正在前往 V2；現行規範見 [architecture.md](architecture.md) 與各層 AGENTS.md。                                                                                                      | 每條規則在實作與適用驗收通過後，同步更新現行規範、相關 AGENTS.md 及檢查。記下切換的提交與證據後，該條才生效。                          | 工作樹已同步客戶端契約、SDK 所有權及具名跨域消費者規則。已於 [ed0bf0d](https://github.com/963sup/app-line-mini/commit/ed0bf0da2fccb78ebf95a8959ebbaef7dce4b456) 生效，對應的架構檢查及驗收結果見下方。                                                                                                |
| M07 | 舊數據來自 V1，V2 使用本節指定提交另建基準。                                                                                                                                           | 對基準與遷移提交分別產生 AST、操作清冊與正式建置，逐項比對 Route ID、RPC ID、HTTP 方法與路徑、集合所有權及跨域依賴。每筆差異記錄原因。 | 基準 AST 見下方。兩版正式 RPC manifest、HTTP 清冊、集合及跨域差異已逐項比對，結果見下方。                                                                             |

**基準結果（M03、M07）。** 在上述提交的獨立檔案樹，以全新 Firestore Emulator 執行 `node --test tests/integration/webhook.test.ts`，17 項通過、0 跳過，包含三個批次處理情境。相同提交執行 `node tests/architecture/architecture.ts --view` 得到 932 個生產模組、2,649 筆依賴引用及 49 個集合。框架入口含 92 個 File Route 宣告、1 個根路由及 59 個 Server Function 宣告。正式 RPC ID 須由建置產物比對。

**本地遷移比對（M01–M07）。** 對上述基準的獨立 Git 檔案樹與遷移工作樹分別執行架構 AST 與正式 Vite Build。兩份 SSR manifest 的 59 組 RPC ID 與 handler 名稱逐筆相同。92 個 File Route、根路由、32 組 HTTP 方法與路徑、操作清冊及 49 個集合的所有者均相同。首次遷移（ed0bf0d）有 938 個生產模組、2,672 筆依賴引用。新增模組涵蓋帳戶綁定判定、有效註冊身分查詢、憑證交換、群組資源查詢、交談私訊及 Explore 客戶端契約。App 與 Routes 對跨域 index 的 55 筆直接引用已改用具名客戶端契約。跨域直接引用從 9 筆增至 10 筆，新增 Interaction 管理查詢對 Account 識別規則的使用。[具名消費者](../../src/contexts/context-mapping.json)

- M01、M04 的 LINE 驗證由平台 Adapter 執行，Account 用例決定已驗證身分能否交換登入憑證。Firebase Session 仍由原入口處理。[憑證交換](../../src/contexts/account/application/commands/identity/exchange-line-credential.ts)
- M02、M03 的群組摘要私訊、資源授權經 Interaction 具名用例，Bot 官方帳號查核與標記已讀經 LINE Adapter。來源交易、Webhook 驗簽與 worker 的租約仍依原接線。197 個 Node／Emulator 案例通過，含 Webhook 批次失敗及重送。[私訊用例](../../src/contexts/conversation/application/commands/conversation/deliver-conversation-response.ts)
- M05、M06 的 SDK 所有權、App 與 Routes 的客戶端契約、具名跨域消費者已納入架構檢查，包含負向測試。以四個合成服務端設定值建立正式產物，201 個 Client 檔案均未出現這些值。從瀏覽器入口追蹤執行期依賴至 RPC 邊界，Rich Menu 的 grid 保留唯一 Bot SDK 型別引用。執行期證據以實際通過的環境為限，受控 LINE Channel 的平台送達與裝置驗收待執行。

**本地驗收結果。** `pnpm verify:full` 外層退出碼為 0。主 Playwright 套件 65 項通過、4 項跳過，其中 3 項需啟用真實 OpenAI，1 項需 Google Maps 瀏覽器測試金鑰。Firebase 與 Rich Menu 專項通過。全庫命令執行期間另完成 Account 登入資格與瀏覽器依賴檢查調整；最終程式快照另跑 197 項 Node／Emulator 測試、3 項 Firebase 身分測試、架構、型別、格式、Lint、正式 Build 與 Bundle 檢查，均通過。正式 LINE 真機送達仍待驗收。

**M02 接線複核。** 註冊 postback 交由 LINE Adapter 核對官方帳號，Account 決定既有綁定及註冊結果。Webhook 即時回覆與標記已讀由 LINE Adapter 執行；群組摘要的接收者及簽到資格由 Interaction 與來源 Repository 判定。背景 worker 的 command 分支執行登記的 handler，reply 分支使用原事件的回覆憑證，平台回覆 400 時結束該筆工作；outbox 分支重新查核來源資格，依固定 retry key 處理 Push 已接受、暫時失敗及拒絕。每日摘要只允許為本人設定，取消不需查核收件人。[簽到資格](../../src/contexts/interaction/application/queries/binding/authorize-bound-attendance.ts) · [摘要收件人驗收](../../src/contexts/conversation/tests/application/conversation/digest-recipient.test.ts) · [背景工作接線](../../src/bootstrap/operations/line-messaging/line-worker.server.ts)

**本次實作及回歸。** [85a4353](https://github.com/963sup/app-line-mini/commit/85a43536484cd093cfa5a73a5cc641cd24d5643a) 已整合簽到與摘要收件資格。`pnpm verify:full` 退出碼 0，198 項 Node／Emulator 測試通過，主 Playwright 65 項通過、4 項跳過（真實 OpenAI 3 項、地圖選址 1 項）。Firebase 與 Rich Menu 專項通過。M05 受控 LINE Channel 真機送達待驗收。

**M07 最終比對。** 相對 507d4ba，940 個生產模組、2,676 筆依賴引用中有 11 筆跨 Context 引用。新增兩筆均由 Interaction 使用 Account 的公開識別規則，消費者分別是群組管理查詢與簽到授權。基準的跨域引用全部保留。兩份正式 SSR manifest 的 59 組 RPC ID 與 handler 完全相同；92 個 File Route、根路由、32 組 HTTP 方法與路徑、操作清冊及 49 個集合的所有權逐項一致。

**M05 分項驗收。** 各項對應上方[機械化驗收規則](#機械化驗收規則)。依實際使用的 LINE 能力核對[整合清冊](../../src/infrastructure/integrations/line/README.md)，在同一提交記錄適用項的結果。

| 入口或產物                     | 通過條件與證據                                                                                                                                                                                | 基準狀態                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 生產模組及公開契約             | 以 [AST 檢查](../../tests/architecture/architecture.ts)核對 SDK 歸屬、Port、Core、跨域公開入口、轉匯出與循環。Bootstrap 的業務責任另依呼叫點審查。                                            | 已有 AST 基準，V2 各規則的正反例待核對。 |
| 正式瀏覽器產物                 | 執行 `pnpm build` 與 `pnpm check:bundle`，檢查特權依賴的可達性，另核對公開環境與傳輸輸出中的憑證隔離。                                                                                        | 待建置並記錄隔離證據。                   |
| RPC、HTTP、Firebase 與 Webhook | 契約清冊一致，正式入口的允許與拒絕符合相同政策。核對身分、原始本文驗簽及適用的 Firebase 直連操作。                                                                                            | Webhook 基準見 M03。身分與其餘入口待驗。 |
| 事件、派送與跨域交易           | 以 [Repository 事件重試](../../tests/integration/retry-repository-events.test.ts)、[通知](../../tests/integration/notification-inbox.test.ts)等案例核對重送、外部回應遺失及交易回滾後的狀態。 | 待按受影響的事件與交易驗收。             |
| LIFF 與正式 LINE Channel       | 瀏覽器測試驗證可用、取消、拒絕與不支援。涉及平台送達或裝置能力時，在受控 Channel 記錄真機結果。                                                                                               | LIFF 行為與真機結果分別待驗。            |

### V1 歷史遷移映射與驗收基準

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

首輪基準採 `5f45069` 工作樹。既有 AST 視圖辨識 735 個生產模組和 1,861 筆依賴引用，`check:architecture`、`typecheck` 和 `lint` 通過。先建立路徑映射與解析匯入，再移動框架入口、抽出頁面、建立 Context 公開入口，最後更新驗收、UI Bundle 與工具入口。目標圖指定的預留能力目錄只放架構指引，Port、Adapter 或共用抽象有實際用例消費時才實作。

前後 AST 視圖辨識到相同的 79 個 File Route ID、1 個根路由、32 組 HTTP 方法與路徑、56 個 Server Functions 和 45 個 Firestore 集合所有權。分別建置 Git 基準與遷移工作樹，兩份 SSR 產物的 56 筆 RPC 識別完全相同。遷移後視圖包含 798 個生產模組和 2,108 筆依賴引用，增加的邊包括拆出的 UI 元件及公開契約轉匯出。

V1 歷史遷移紀錄所使用的工作樹以 `7074b2b32786` 為 HEAD，當時含未提交修改；並非 V2 當前 HEAD 或驗收結果。AST 視圖中，兩端分屬不同 Context 的直接引用共 9 筆，合併為 5 條有向邊，包括 IAM → Account（2）、Project → Account（3）、Repository → Account（1）、Repository → IAM（1）、Notification → Interaction（2）。後續以相同範圍比對新增或移除的邊，從異動的公開契約反查直接消費者與再匯出入口，並循 Bootstrap 註冊點核對受影響的事件訂閱。

## Runtime 與驗收

- `vite.config.ts` 使用 Start 預設根入口，並以 `^(functions|handlers)$` 排除傳輸實作目錄。透過 `pnpm build` 生成 `src/routeTree.gen.ts`。Start 設定開啟 Import Protection 的 error 模式。CSRF request middleware 繼續套用 RPC。
- 移動 RPC 檔案會改變 Start 預設的正式環境雜湊。設定保留遷移前的來源識別以支援既有客戶端，開發環境沿用 Start 本身的編碼。
- 根層及 src 指引維護共同決策；目錄只在有獨有約束時加入指引。業務規格與術語由來源 CONTEXT.md、language.md 維護。
- `pnpm check:architecture` 驗證目錄結構、指令鏈容量與引用路徑、框架與 Bootstrap 入口、AST 匯入、循環、執行環境及 Firestore 所有權，並比對操作契約清冊。`node tests/architecture/architecture.ts --view` 產生可比對的有向 JSON。
- 現行驗收入口與順序沿用 [pnpm 指南](pnpm.md#分階段與並行驗收)。各遷移項目的生效證據依 [V2 遷移與驗收矩陣](#v2-遷移與驗收矩陣) 確認。
- 跨層開發可從[八種正式執行路徑](../../src/README.md#完整執行路徑)定位入口、來源契約與定向測試。各層依賴與啟用條件仍以生效矩陣及作用域指引為準。

[原始碼指引](../../src/AGENTS.md) · [操作清冊](operations.md) · [架構檢查](../../tests/architecture/architecture.ts) · [TanStack 版本與驗收](tanstack.md)

群組訊息收集能力的依賴、集合歸屬與驗收條件由[群組訊息治理契約](../design/line-group-message-policy.md#驗收)定義。交付該能力時，架構檢查與隔離環境的生命週期驗收須一併納入。

### 0022 領域權責切換

M06 的生效規則及範圍見 [0022](../decisions/README.md#decision-0022)、[現行架構](architecture.md)與各作用域指引。工作樹以 f8c3745 為基準比對。M07 的 AST 保留 152 個原框架入口及 13 筆具名直接跨域依賴，只有五個新 HTTP 檔案路由。隔離基準與變更後的正式 SSR 建置保留同一組 59 個 RPC ID 及 handler。全部 32 組既有 HTTP 方法與路徑保留，另新增五組有身分驗證的 POST。根集合由 50 增至 55，只有 Conversation 的兩個既有集合變更所有者，實體名稱、索引及 TTL 維持原設定。[移交映射](../../src/contexts/responsibility-transfer.md) · [HTTP 清冊](../../src/routes/api/README.md)

### 0022 職責收斂複核

以 0022 交付後的工作樹作為本輪基準。Graphify 和 Repomix 建立正反向依賴視圖，TypeScript Native LSP 追查 15 個 Context 的代表符號及受影響入口。AST 比對保留 43 個有程式的 Domain Module、157 個框架入口及 55 個根集合所有者。具名直接跨域匯入由 13 筆降為 12 筆，移除 Interaction 舊交談查核對 Account 的直接參照。掃描到的生產模組匯入圖無循環。正式建置維持 59 組 RPC ID 與 handler，HTTP 清冊維持 37 組方法及路徑。[Domain Module Map](../../src/contexts/domain-map.md#domain-module-map) · [直接匯入](../../src/contexts/context-mapping.json)

Conversation 持有適用的收集範圍、附件及候選重算。Interaction 提供在席、啟用狀態及歸屬世代。通知入列及重送路徑共用 Notification 的來源查核。Repository 同一快照提供完整讀權、有效 Owner 資格與歸屬世代，庫內 Workflow Run 與跨庫後續工作、個人成就各由自己的用例提交。目的 Issue 建立仍沿用同一 Repository 來源交易。[來源與協作](../../src/contexts/README.md#具名跨域契約) · [作用域驗證](../../tests/integration/context-activation.test.ts)

### 0022 架構穩定性複核

逐筆取自本輪 AST 的直接消費者。歸屬、公開入口與現行登記以 [Context Mapping](../../src/contexts/context-mapping.json) 和 [具名跨域契約](../../src/contexts/README.md#具名跨域契約) 為準。下表記錄本輪核對理由。

| 消費端與檔案 | 提供端 | 現行用途與裁定 |
| --- | --- | --- |
| IAM [Owner 資格輸入](../../src/contexts/iam/contracts/operations/membership/change-owner-eligibility.input.ts) | Account | 共用帳戶識別、成員識別與名冊版本契約。資格命令由 IAM 定義。 |
| IAM [Team 成員輸入](../../src/contexts/iam/contracts/operations/membership/change-team-membership.input.ts) | Account | 同時核對 Team 識別。Team 歸屬與名冊的版本由 Account 提供。 |
| Interaction [群組設定](../../src/contexts/interaction/application/commands/binding/manage-line-group.ts) | Account | 保留舊 Repository 通知設定的組織作用域判斷。 |
| Interaction [綁定出勤資格](../../src/contexts/interaction/application/queries/binding/authorize-bound-attendance.ts) | Account | 辨識組織來源後核對綁定歸屬。Repository 裁定出勤。 |
| Interaction [綁定作用域](../../src/contexts/interaction/application/queries/binding/resolve-line-resource.ts) | Account | 按組織、Owner 與 Team 識別解析資源。當前治理資格由組裝取得。 |
| Notification [關閉事件處理](../../src/contexts/notification/application/event-handlers/delivery/line-group-issue-closed.ts) | Interaction | 沿用能力生效時點與綁定世代規則。通知入列及派送由 Notification 裁定。 |
| Notification [群組通知出站 Port](../../src/contexts/notification/application/ports/out/delivery/group-notification-sources.ts) | Interaction | 收斂到派送實際消費的綁定與能力欄位。 |
| Project [建立輸入](../../src/contexts/project/contracts/operations/project/create-project.contract.ts) | Account | 共用可選組織作用域的輸入契約。Project 負責建立操作。 |
| Project [清單輸入](../../src/contexts/project/contracts/operations/project/list-my-projects.contract.ts) | Account | 共用組織與會話主體的識別驗證。Project 負責查詢邊界與投影。 |
| Project [生命週期輸入](../../src/contexts/project/contracts/operations/project/manage-project.contract.ts) | Account | 沿用組織識別規則。Project 管理改名、關閉、重開、刪除與版次。 |
| Repository [授權輸入](../../src/contexts/repository/contracts/operations/access/manage-access.input.ts) | Account | 沿用組織與 Team 識別，Repository 核對庫和指派作用域。 |
| Repository [角色接點](../../src/contexts/repository/contracts/repository-role.ts) | IAM | 角色值與驗證同源。傳輸驗證及資料寫入 Port 共用此接點。 |

局部開發由 [需求索引](../../src/contexts/README.md#從需求找到修改點)定位模型、用例、接線及測試。固定證據、同交易來源查核與事件訂閱維持具名合作。源事件發布與目的消費分別沿用既有 Repository Event Bus 交易及去重條件。[執行期協作](../../src/contexts/README.md#具名跨域契約)

TypeScript Native LSP 取樣 43 個 Domain Module 並追查跨域與組裝契約。AST 確認本輪前後均有 12 筆直接依賴，產生的靜態依賴圖無循環。157 個框架入口及 55 個根集合所有權維持一致。型別、架構、操作契約及 API 文件檢查通過。定向驗證包含 3 項純測試及 8 項 Emulator 整合案例。群組通知案例涵蓋離群與重送，庫授權案例涵蓋具名角色及當前來源權限。

### Tools 語意移交

既有 LINE 確認與 Tools 入口沿用原契約。Conversation 保存人工確認及來源證據，Bootstrap 在原交易組裝目的域命令。Project 持有獨立待辦，Schedule 持有曆日行程與提醒，Content 持有限制原讀者的公告，Finance 持有待補證據草稿。Automation 評估摘要觸發，派送沿用現有路徑。Project 與 Schedule 分別新增 `projectTasks` 和 `scheduleCalendarEntries` 根集合。以政策世代、來源類型、識別及版本建立冪等鍵，連同原始庫歸屬世代查核。歷史資料透過既有命令採納，查詢維持唯讀。[目的域接線](../../src/bootstrap/operations/line-messaging/conversation-tools.server.ts)

#### Tools 生命週期

Tools 沿用既有 LINE 群組操作入口，新增目的域日期修改、Schedule 取消、Content 撤回及 Finance 申報的具名命令。Project 和 Schedule 以目前日期避免覆蓋較新的安排。取消與撤回保留原識別，背景摘要重新讀取有效日期及狀態。Finance 固定同庫收據版本後，在同一交易將草稿轉為正式核銷案件。[瀏覽器旅程](../../tests/browser/line-group-notifications.spec.ts) · [交易驗證](../../tests/integration/line-conversation.test.ts)

#### Tools 直接操作

五個既有頁面提供按帳戶及儲存庫定位的直接管理入口。Project 工作清單與 Schedule 日期安排沿用採納時使用的集合和轉移規則。Content 公告在相同發布資源上按版次編輯或撤回。Finance 表單選擇同庫固定收據後送入既有申報及獨立核銷，正式案件可由適格操作者從任一入口查閱。群聊採納記錄維持來源資格查核與原歸屬世代；直接清單不讀出受群聊來源限制的候選或衍生項目。兩個畫面投影在操作後均依同一目的域狀態重新讀取。[操作清冊](operations.md) · [瀏覽器旅程](../../tests/browser/line-group-notifications.spec.ts)

### 現行架構複核

2026-12-11 以 `00ceed2` 為取證基準。Graphify 的索引 SHA 與工作樹起點一致，使用依賴與反向消費者定位 Conversation 接線。Repomix 1.19.0 封裝 Core、Bootstrap 與各 Context 章程，共 158 個檔案。TypeScript Native LSP 7.0.2 驗證 `resolveConversationToolRows`、`readExpenseClaim`、`repositoryEvents` 和 `withPrincipal` 的定義。既有 AST 掃描 1,138 個 TypeScript 檔案，生產視圖辨識 1,069 個模組、15 個 Context、46 個 Domain Module。修正前後的依賴引用為 3,106 與 3,107 筆，均有 12 筆直接跨域匯入、159 個框架入口與 58 個根集合所有者。HTTP 清冊有 37 組方法及路徑。[現行架構基準](architecture.md#現行架構基準) · [AST 檢查](../../tests/architecture/architecture.ts)

| 分類 | 條款、實際路徑與根因 | 處理及證據 |
| --- | --- | --- |
| 現行規範違規 | 現行「領域模組」與「執行流程」由來源用例判定業務結果。原 `readConversationToolRows` 由 Tools 和每日摘要呼叫，Bootstrap 在接上目的域用例後，自行決定缺少目的資料、資格拒絕和失效如何影響已確認事項。歷史相容投影曾與交易接線放在同一函式。 | Conversation 的 `resolveConversationToolRows` 持有結果取捨。Bootstrap 經公開 Application 契約傳入原交易上的目的讀取，維持歷史回退及失效略過。Graphify 確認兩個消費者，LSP 解析至 Conversation，Emulator 覆蓋 Tools 與摘要的來源撤回、重送及分頁。[Tools／摘要接線](../../src/bootstrap/operations/line-messaging/conversation-tools.server.ts) · [Conversation 查詢](../../src/contexts/conversation/application/queries/conversation/read-conversation-projections.ts) |
| 現行規範違規 | 全庫「以當前來源授權決定明細、清單」與 Finance 作用域要求固定證據。Tools RPC → `nativeTools` → `listExpenseClaims` 曾在 Bootstrap 重複寫入申請人、Owner、證據與核銷提示判定。Finance 明細走 HTTP → `performExpenseClaim` → `manageExpenseClaim`，兩條入口各自維護讀取政策。 | Finance 的 `readExpenseClaim` 供清單和單筆使用，沿用原 Repository 資格與同一交易的收據檢查。LSP 解析到 Finance。隔離案例核對申請人、另一位 Owner、一般讀者，以及固定證據刪除後兩條用例的結果。[Tools 組裝](../../src/bootstrap/operations/tools/native.server.ts) · [Finance 用例](../../src/contexts/finance/application/commands/expense-claim/manage-expense-claim.ts) · [交易案例](../../tests/integration/context-activation.test.ts) |
| 文件漂移 | 現行「架構基準」表沿用 0022 當時的 43／157／55。現有 Domain、`createServerFn` 與集合清冊已有新增用例，數值未隨實作更新。現行「靜態依賴」表也缺少同文件「頁面與導航」已允許的 Loader 查詢入口。 | 以 AST 重取數值，框架入口為 97 個 File Route、1 個根路由及 61 個 Server Function。明列 Loader 使用具名查詢 Server Function。歷史驗收保留供比較。[現行矩陣](architecture.md#靜態依賴) · [頁面與導航](architecture.md#頁面與導航) · [AST](../../tests/architecture/architecture.ts) |
| 待採納的 V2 驗收規則 | 「機械化驗收規則」將 Bootstrap 業務所有權、交易重送及正式 Browser Bundle 列為分別驗收的條件。既有 AST 掃描路徑與宣告，無法從合法匯入判斷回傳分支的語意。 | 以兩條 Tools 路徑的來源查讀及定向 Emulator 補足證據。維持 M06 既有生效範圍。正式 Browser Bundle、真機 LINE 及其他 M05 條件各依適用範圍驗收。[M05／M06](#v2-遷移與驗收矩陣) · [V2 驗收規則](#機械化驗收規則) |
| 驗收缺口 | 「Runtime Isolation」與「Real LINE Acceptance」需要當前正式建置產物及受控實機結果。`vite.config.ts` 的 Import Protection 和 `startInstance` 的 RPC CSRF 設定只提供靜態接線證據。 | 本輪未執行正式 Build、Bundle、Playwright 或真機 LINE。Firebase Rules 僅回查來源及 Emulator 載入，缺少本輪逐條直接用戶端 Rules 驗收。[Vite](../../vite.config.ts) · [Start](../../src/start.ts) · [Firestore Rules](../../src/infrastructure/integrations/firebase/deployment/firestore/firestore.rules) |

全庫依賴檢查涵蓋 Core 公開機制、Bootstrap 入口、各 Context 的直接跨域匯入、Infrastructure SDK／集合所有權、App 公開入口和 Routes。代表路徑另追到執行責任。Core 的 `matchesRequiredSubject` 比對已驗證主體，業務授權仍由來源用例持有。Repository 事件的 `publish` 在來源交易建立事實和投遞紀錄，`consume` 在自己的交易呼叫 Bootstrap 登記的訂閱者後確認完成。Inbox 的 `inboxOptions` 經正式 RPC 讀取，Account 的 Snapshot 經 Firebase Client 與 Security Rules 接線。[Core 比對](../../src/core/authorization/expected-subject.ts) · [事件訂閱](../../src/bootstrap/events/repository-event-bus.server.ts) · [事件 Adapter](../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts) · [Inbox Query](../../src/app/features/notification/inbox/inbox-query.ts) · [Account Snapshot](../../src/app/features/account/directory/account-directory.ts)

`pnpm check:architecture`（含操作契約）、`pnpm check:api-docs`、`pnpm typecheck` 均通過。架構邊界、操作契約及 Conversation 已確認來源投影共 5 項純測試通過。預設 Firestore 埠 8080 遭占用，改以獨立本機埠啟動 Emulator。Conversation、Repository 事件重試與 Context 啟用共 15 項通過，Finance 修改後另重跑 1 項並通過，兩次隔離命令皆以 0 結束。[Conversation](../../tests/integration/line-conversation.test.ts) · [Repository 重試](../../tests/integration/retry-repository-events.test.ts) · [Context 啟用](../../tests/integration/context-activation.test.ts)


### Tools 邊界補查

沿用 `00ceed2` 作為索引起點，並回查工作樹。Graphify 確認 LINE Tools 與每日摘要共同使用 Conversation 接線。Repomix 1.19.0 封裝當時的 28 份 README 與 Tools 展開路徑，共 37 個檔案。28 份 README 的相對檔案連結逐一解析。新增 RPC Schema 模組後，AST 檢查涵蓋 1,139 個 TypeScript 檔案，生產視圖含 1,070 個模組、3,107 筆依賴引用與 58 個根集合所有者，操作契約及 HTTP 清冊檢查通過。[架構基準](architecture.md#現行架構基準) · [AST](ast.md)

| 分類 | 條款與調整 | 定向證據 |
| --- | --- | --- |
| 業務職責越界 | 依現行「領域模組」及 `src/AGENTS.md`，Schedule 負責日曆種類及取消狀態，Content 負責公告披露狀態。`nativeTools` 經兩域的公開 Application 契約使用 `isCurrentCalendarEntry`、`isPublishedAnnouncement`。保留頁面游標、列結構、原查詢範圍及交易。 | Native LSP 7.0.2 定位 Schedule 判定。整合案例從直接入口建立、讀取和取消日曆項目，以及發布和撤回公告。[組裝](../../src/bootstrap/operations/tools/native.server.ts) · [Schedule](../../src/contexts/schedule/ports.md) · [Content](../../src/contexts/content/ports.md) |
| 職責錯置 | 依 Routes 的傳輸驗證責任，`nativeToolsInput` 移到具名 RPC 旁。Bootstrap 只接收已驗證的操作輸入，RPC 維持相同 Schema、方法及公開型別。依 App 的 Feature 與 Workflow 分工，Tools Feature 公開 `nativeToolsKey`，Workflow 繼續協調直接操作及群聊結果的交互重讀。 | Native LSP 7.0.2 定位 RPC Schema 與 Feature 查詢鍵。型別、正式 Build 和 Bundle 檢查通過。[RPC](../../src/routes/functions/tools/native.functions.ts) · [Feature](../../src/app/features/tools/native/index.ts) · [Workflow](../../src/app/workflows/tools/tools-workspace.tsx) |
| 文件漂移 | 現行依賴矩陣允許 Loader 使用具名查詢 RPC，依賴圖補上相同方向。Routes 和 App README 登記 Tools 的公開入口。 | 架構及操作契約清冊檢查通過。[靜態依賴](architecture.md#靜態依賴) · [Routes](../../src/routes/README.md) · [App](../../src/app/README.md) |

定向驗收涵蓋 15 個案例。13 個在 Firestore 隔離埠通過，另外 2 個在 Auth、Firestore 與 Storage 同時啟動時通過，包含先前因缺少 Auth 而失敗的 Content HTTP 案例，以及新增的直接 Tools 清單案例。正式 Build 與 Bundle 檢查通過。其他 V2 生效條件仍依遷移矩陣，部署及受控 LINE 真機交付待各自驗收。[整合案例](../../tests/integration/context-activation.test.ts) · [V2 遷移與驗收矩陣](#v2-遷移與驗收矩陣)

### 資格、呈現與文件複核

| 分類 | 規範與處理 | 驗證 |
| --- | --- | --- |
| 業務職責越界 | 依 Bootstrap 作用域的來源資格及拒絕口徑規則，直接 Tools 的清單資格及寫入提示使用 Project、Schedule、Content、Finance 的具名判定。Schedule 持有曆日輸入與種類比對，Finance 持有原幣轉換及會員資格的先後次序。Bootstrap 保留已驗證主體、完整來源讀取、Owner 對應、歸屬世代、收據存在性依賴及交易接線。 | Native LSP 7.0.2 定位 Schedule 與 Finance 用例。定向案例驗證正確種類在封存時回傳 forbidden，異種類回傳 not-found，無日期提醒仍回傳 invalid，且拒絕不改已存在的行程。[操作](../../src/bootstrap/operations/tools/native.server.ts) · [整合驗收](../../tests/integration/context-activation.test.ts) |
| 讀取職責越界 | 依 Repository 的來源讀權與現行架構的 Application 責任，Pulse 查詢判定完整讀取、UTC 範圍及參與者可見性。Bootstrap 建立唯讀交易並注入事件查詢。 | Graphify 以 `00ceed2` 找到正式呼叫與測試，回查當前工作樹。隔離案例驗證同庫彙總、區間、重關及撤權。[Pulse 查詢](../../src/contexts/repository/application/queries/pulse/read-pulse.ts) · [Pulse 測試](../../src/contexts/repository/tests/integration/pulse/read-pulse.test.ts) |
| 重複 Schema 與呈現職責 | Routes 的 Tools RPC 重用 Content 和 Finance 已發布 Schema 的共用欄位。Tools Feature 持有 TanStack 無限查詢、異動、表單及局部快取。Workflow 注入收據元件及跨 Feature 失效回呼。 | 對原 Tools Schema 比對 660 組解析結果及欄位錯誤。LSP 查到 Content 契約及 Feature。兩個 Tools 瀏覽器旅程驗證直接與群聊操作。[Schema](../../src/routes/functions/tools/native-input.ts) · [Feature](../../src/app/features/tools/native/repository-tools.tsx) · [Workflow](../../src/app/workflows/tools/tools-workspace.tsx) |
| 文件漂移與既有例外 | Schedule 作用域補上曆日模組，LINE README 登記既有群聊媒體及摘要傳輸。現行矩陣說明 Feature 可取用瀏覽器安全的具名 Operation Schema，AST 指南記錄 Workspace Provider、Rich Menu SDK 型別、本機 Mock 及 Loader 語意的查核範圍。 | 比對公開入口、實際匯入與 AST 有向圖。現行規則與 V2 機械化目標依原採納條件生效。[Schedule 指引](../../src/contexts/schedule/AGENTS.md) · [LINE 群組 Adapter](../../src/infrastructure/integrations/line/messaging/group/README.md) · [現行矩陣](architecture.md#靜態依賴) · [AST](ast.md) |

逐份核對 28 份原始碼 README 的範圍與證據如下。根層及 Bootstrap 兩份核對根入口、操作、事件與依賴目錄。App 五份核對 Layout 與 Feature 匯出、Conversation 查詢鍵、Interaction 延遲入口及 Project Table 的 60 列虛擬化門檻。Contexts 八份核對公開面與映射，以及 Follow、綁定、Item、Actions、File、Issue、Pulse 的具名規則及消費路徑。Core 兩份與 Environments 一份核對共用契約、公開設定和服務端讀取。Infrastructure 六份核對實際技術目錄、Firebase SDK 與部署檔、LINE 的事件及交付 Adapter、Interaction 的 Firestore 集合。Routes 兩份核對具名 RPC、HTTP 生成清冊及路由樹。shadcn 的 README 核對 registry aliases、元件、Hook 及工具入口。Repomix 1.19.0 封裝這些 README 與 Tools 入口，共 38 個檔案。[原始碼導覽](../../src/README.md)

架構、操作契約、HTTP 清冊、型別、定向 Lint、正式 Build 與 Bundle 檢查通過。Tools、Conversation 及 Context 啟用共 16 個隔離 Emulator 案例，另有 Pulse 1 個與 Tools 瀏覽器 2 個通過。正式 LINE 真機交付、部署端設定與逐條 Client Security Rules 驗收仍屬各自的外部或專項驗收。[V2 遷移與驗收矩陣](#v2-遷移與驗收矩陣)

### 治理作用域與 Finance 資格接線

以 `eb204d5` 為檢查基準。Graphify 索引與基準一致；Repomix 1.19.0 封裝 15 份章程及三份共用資源與依賴清冊。TypeScript Native LSP 7.0.2 解析 Finance 三個消費者至同一用例，並核對 Schedule 行程與 Content 公告的來源用例。

| 採納項 | 實作與驗收 |
| --- | --- |
| Resource Scope／Business Capability | 現行架構、DDD 領域地圖及作用域指引採用七種治理作用域。具名能力依各來源用例判定資格及政策。[治理模型](../../src/contexts/domain-map.md#resource-scope-與-business-capability) |
| Finance 資格與交易 | HTTP、直接 Tools 和群聊草稿共用 Finance 的 Repository 資格轉換。相同交易使用 IAM 的當前評估，並由 Content 查核固定收據版次。隔離案例覆蓋組織成員提交、另一位有效直接 Owner 核銷、原幣及固定版次。[Finance 用例](../../src/contexts/finance/application/commands/expense-claim/manage-expense-claim.ts) |
| Schedule／Content 來源資格 | 隔離案例覆蓋改期競爭、行程取消、來源撤權、公告撤回、固定檔案版次與 HTTP 公告契約。[來源驗收](../../tests/integration/context-activation.test.ts) |

`pnpm typecheck` 與 `pnpm check:architecture` 均通過。後者掃描 15 個 Context、1,158 個 TypeScript 檔案並核對操作契約。隔離 Firebase Emulator 定向回歸 18 項通過。各案例按既有 Repository 路徑及實際組織資格驗證；新增跨作用域查詢與聚合仍需具名用例及入口驗收。

### 正式行程跨作用域查詢

`schedule.appointment.agenda` 沿用既有 HTTP 路徑和 Principal，接受至多 30 筆具名行程引用。Schedule 把可見且仍有效的 User Repository 與 Organization Repository 行程合成唯讀議程。每筆在同一快照沿用單筆讀取的來源授權與歸屬世代；記錄仍由原 Appointment 保存。[操作清冊](operations.md) · [Schedule Port](../../src/contexts/schedule/ports.md)

Graphify 以 `eb204d5` 定位既有路由、IAM 授權下游和交易組裝。Repomix 1.19.0 封裝 50 份章程、模型、Port、映射和議程接線。TypeScript Native LSP 7.0.2 從 HTTP 解析 Bootstrap 議程入口，並從 Bootstrap 解析 Schedule 查詢與 Repository 來源授權。現行 [Domain Module Map](../../src/contexts/domain-map.md#domain-module-map) 列出 15 個 Context 的已知適用作用域及合法關係。

`pnpm typecheck`、`pnpm check:architecture` 與受影響 TypeScript 的 Oxlint 均通過。隔離 Emulator 的 Context Activation 十項通過；新增 HTTP 案例涵蓋同 ID 跨庫、去重、改期版次、歸屬世代、撤權及取消後的明細重讀。既有 Finance 與 Content 回歸在同組驗收通過。[定向驗收](../../tests/integration/context-activation.test.ts)

議程前後的 AST 視圖皆包含 46 個有程式的 Domain Module、12 組具名直接跨域依賴及 58 個根集合所有權。API 文件清冊檢查通過，Playground 安排跨日行程、版本衝突及取消的 Playwright 回歸一項通過。議程經 HTTP 正式身分與輸出契約驗收。

### 核准費用與公告集合查詢

| 正式操作 | 授權、資料及驗收 |
| --- | --- |
| `finance.expenseClaim.summarize` | 在單一唯讀交易逐筆沿用單筆 Finance 查詢的組織成員、來源完整讀權、申報人或直接 Owner 資格、歸屬世代及 Content 固定收據。只讀取指定引用，以原幣分組統計仍可讀的核准案件。HTTP 驗證跨組織庫、去重、金額超出安全整數範圍仍精確、收據失效及撤權。[Finance Port](../../src/contexts/finance/ports.md) |
| `content.announcement.feed` | 在單一唯讀交易逐筆沿用 Content 的單筆披露規則。HTTP 驗證跨個人庫與組織庫、作用域隔離、去重與撤回；檔案回歸驗證固定版次、封存及撤權。[Content Port](../../src/contexts/content/ports.md) |
| `schedule.appointment.agenda` | 同組 Emulator 重跑跨個人庫與組織庫的正式 HTTP 議程，覆蓋歸屬世代、改期、取消及撤權。[Schedule Port](../../src/contexts/schedule/ports.md) |

Graphify 以 `eb204d5` 定位既有 Finance 單筆揭露規則。Repomix 1.19.0 封裝 52 份章程、模型、Port、映射和新查詢接線。TypeScript Native LSP 7.0.2 解析兩個 HTTP 入口、Bootstrap 組裝及其來源查詢。AST 前後核對 15 個 Context、46 個 Domain Module、12 組具名直接跨域依賴及 58 個根集合所有權。

隔離 Firebase Emulator 十三項通過，外層退出碼 0。型別、架構及操作契約、API 文件與受影響 TypeScript 的 Oxlint 通過。三項查詢各自沿用既有治理政策，適用於已指明且當前可讀的資源。Enterprise 或 Team 全域發現、治理報表及跨來源事件仍依具名決策與逐條驗收生效。[驗收案例](../../tests/integration/context-activation.test.ts)

### User 個人業務能力

Features 依行程、待辦、公告、核銷排列，連向既有 TanStack 頁面，並以目前路由呈現選中。Schedule 與 Project 沿用既有聚合及交易，各依 User 限定清單及異動。Content 公告依本人可讀的來源收件，Notification 以公告來源世代和版次判定已讀。Finance 以 User 保存草稿與申報進度，依當前 IAM 成員資格接受明確指定的費用承擔組織。收據以 Content 固定版次保存，首版接受 256 KiB 以內的 PNG、JPEG 或 PDF，正式申報與草稿移除原子提交。[*Features* 與使用者旅程](../../tests/browser/workspace-navigation.spec.ts)

Graphify 以 `eb204d5` 定位既有路徑。Repomix 1.19.0 對照操作契約與組裝，TypeScript Native LSP 7.0.2 驗證 Schedule、Project、Notification 與 Finance 的來源接線。隔離 Firebase 驗收涵蓋 User 資料隔離、公告來源撤權、更新競爭與重送、收據版次及費用承擔方的獨立審核。[定向整合案例](../../tests/integration/context-activation.test.ts)
