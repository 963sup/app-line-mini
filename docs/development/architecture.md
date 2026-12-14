# TanStack Start 架構

**狀態：唯一生效的架構規範。** 由原 V2 內容收斂。以業務事實、來源所有權、公開契約與必要一致性為基準；不以文件版本或目錄數量決定架構。規範生效不代表所有現存實作已符合，已知落差依本文件的變更與驗收處理。歷史比較由 Git 歷史與具名決策保留，不再維護平行架構文件。

## 現行架構基準

產品採模組化單體、DDD、Ports and Adapters、CQRS 與 Thin Core。Context 數量依 [Domain Map](../../src/contexts/domain-map.md) 及來源章程驗證，不固定為架構目標。業務資料、授權、已發布 HTTP/RPC、交易及事件契約不得因目錄重整而改變。

靜態依賴從呼叫者指向公開介面。操作執行時可以呼叫組裝注入的 Adapter。兩個方向由 Port 接合，Context 的 Domain 與 Application 可獨立於 Firebase、LINE 和 TanStack Start 執行。

```text
src/
  app/                 routes, pages, layouts, features, widgets, workflows, feedback, styles
  routes/              __root.tsx (framework root), api, functions
  bootstrap/          index.server.ts, operations, events, dependencies
  environments/       server.server.ts, client.browser.ts, required-env.server.ts
  core/               operation, command, query, event, identity,
                      authorization, transaction, resource
  contexts/           account, iam, repository, project, contract,
                      notification, interaction, explore, conversation, automation,
                      content, analytics, schedule, finance, knowledge, points
  infrastructure/     schema, persistence, messaging/{event-bus,command-bus,message-bus},
                      execution, scheduling, observability, http, integrations/{firebase,line,…}
  shadcn/
  router.tsx
  start.ts
  routeTree.gen.ts
```

## 治理作用域與業務能力

依 [Domain Map 的現行治理作用域](../../src/contexts/domain-map.md#resource-scope-與-business-capability) 描述操作和查詢所在的資源邊界。來源 Context 為每個具名能力定義適用作用域、資料所有權、授權資格與業務政策。跨作用域清單及統計沿來源契約取得同一權威資料，依當前查閱者的來源資格篩選。

## 原始碼分層

原始碼目錄與具名入口依 [src 導覽](../../src/README.md)，上方目錄樹只示意責任。

## 靜態依賴

### 閱讀方式與規範效力

下列矩陣為現行責任與依賴規範。適用 AGENTS.md 承擔局部約束，架構檢查與行為測試提供證據。發現違規應縮小至實際責任修正，不以放寬匯入權限掩蓋既有錯置。

- `A --> B`：A 可以依賴 B 的指定公開介面；不表示必須依賴、不表示 Runtime 呼叫順序，也不授權 A 匯入 B 的私有實作。
- `subgraph`：目錄或責任分組；不表示組內任意互相依賴。
- 圖為主要依賴的摘要；下方依賴矩陣與強制規則才是本節的完整跨邊界判定依據。未畫出的邊若已在矩陣明確允許，不構成違規。
- 靜態依賴包含 import、import type、re-export 及可解析的 dynamic import；HTTP 網路請求、事件投遞與依賴注入的 Runtime 呼叫另見「執行流程」。

圖解見 [主要靜態依賴方向](../architecture/hexagonal-architecture-dependency-direction.svg)與 [Context 公開面及注入](../architecture/bounded-context-ports-and-adapters.svg)。

### 整體依賴圖

```mermaid
flowchart TD
  subgraph ROUTES["routes/ · 傳輸入口"]
    RPC["functions/ · RPC"]
    HTTP["api/ · HTTP / Webhook"]
  end

  subgraph APP["app/ · UI"]
    PAGE_ROUTE["routes/ · Page Routes"]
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

本矩陣為跨邊界允許清單。MUST 依匯入來源及實際解析後的目標路徑判定；除同一責任範圍內合法依賴、必要的外部技術套件及明確記載的例外外，未列出的跨邊界依賴 MUST NOT 新增。允許依賴不代表可任意使用目標目錄中的檔案，仍須遵守公開入口、具體業務政策及 Runtime 限制。

| 匯入來源（相對 src/）                             | 允許的跨邊界依賴                                                                                                                                      |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page Routes（app/routes/；共用根 routes/__root.tsx）                 | 具名 Page、Layout、Feature；shadcn；樣式；客戶端契約；其他頁面路由；Loader 只呼叫具名查詢 Server Function；改變業務狀態的命令由明確的使用者操作觸發。 |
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

共用呈現工具指既有 app/feedback、app/styles、app/i18n 的具名 Locale 與翻譯入口及具名呈現工具，不是任意 app/ 私有實作。框架根入口 router.tsx、start.ts、server.ts、生成的 routeTree.gen.ts 與測試替身維持現有專屬規則，不由本矩陣推導新的例外。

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
- **MUST** Bootstrap 僅組裝用例、依賴、事件訂閱及交易範圍，不直接操作 Firestore 集合或文件。統一授權入口由 index.server.ts 具名匯出，大型操作依實際需求從 operations 子路徑載入。業務授權、狀態轉移與不變量由來源 Context 判定；Core 僅提供通用機制。
- **MUST NOT** 透過間接匯入、轉匯出或型別匯入規避所有權及 Runtime 限制；不得新增循環依賴。Infrastructure 不得反向匯入 App、Routes 或 Bootstrap。

### Context 內部構件與跨域協作

[Domain Module Map](../../src/contexts/domain-map.md#domain-module-map)記錄現行模組及候選設計。模組的角色依業務事實及交易競爭決定；部署圖、傳輸路徑與 Firestore 集合沿各自的既有治理。候選模組對資料或依賴的接管仍需另行決策並逐項採納。

依 `../../src/contexts/AGENTS.md`、[具名跨域契約](../../src/contexts/README.md#具名跨域契約) 及各 Context 章程判定業務所有權。構件位置沿用既有 domain/、application/{commands,queries,event-handlers,ports/{in,out}}、contracts/，不另造跨域層。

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

LINE 是外部平台，不是獨立 Bounded Context。沿用 @line/bot-sdk、@line/liff、既有 HTTP API 與 infrastructure/integrations/line/{authentication,config,login,messaging,mini-app}。不新增 SDK、巨型 LineService 或逐一轉送所有 SDK 方法的 Wrapper。

| 責任               | 合法接線方式（依具名入口及業務政策）                                                                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 服務端業務操作     | RPC / HTTP、Webhook、事件訂閱、排程或背景工作進入 Bootstrap 已組裝的 Context 用例或 Handler；用例透過注入 Port 使用 LINE Server Adapter。                             |
| Webhook            | routes/api/ → Bootstrap 既有 Webhook 操作 → LINE Webhook Adapter 驗簽與解析；成功後才分派事件或持久收件。                                                             |
| 純 LIFF 瀏覽器操作 | App Feature 使用公開 Browser Adapter；不經 RPC 或 Bootstrap。                                                                                                         |
| LINE 身分驗證      | Browser 提供憑證；服務端驗證，Account 持有帳戶映射政策，Firebase Authentication / 既有 Session 機制建立可信 Principal，IAM 依 Principal 授權；保留現有 Session 接線。 |
| Firebase 受控直連  | 保留既有明確授權的 Snapshot、Storage 等例外；不得擴大來源契約或 Security Rules 已授權的範圍。                                                                         |

- **MUST** 正式程式對 LINE SDK 的直接匯入集中於 LINE Integration。瀏覽器側使用 LIFF SDK；Bot SDK 在 LINE 瀏覽器模組中僅允許既有型別引用，不得產生 Bot SDK 的 Runtime 依賴。
- **MUST** Browser 可達模組不得匯入特權 Server Adapter、服務端環境或憑證；唯一明確登記的 SDK 型別引用不等同 Runtime 依賴，仍須遵守所有權與公開面。Server Functions 的框架 RPC 轉換是傳輸邊界，不允許 Browser Bundle 包含其服務端實作。以 Import Protection、AST 及正式 Bundle 驗證，不單靠副檔名。
- **MUST NOT** Page、Layout、Widget、Workflow 直接呼叫 RPC 或平台 Adapter 以繞過 Feature；Feature 不得匯入其他 Feature 的私有或公開實作，跨域組合交由 Widget、Workflow 或 Page。
- **MUST NOT** 以 LIFF 原生操作、Webhook 驗簽成功或瀏覽器回報取代 Context 的業務授權。多個傳輸入口共用同一業務用例與 Operation Contract；平台原生 Webhook 保留其協定。
- **MUST** 實作前定位實際消費者、所有者、公開入口及執行環境；實作後以 pnpm check:architecture、受影響的 Runtime 測試及必要的正式 Build / Bundle 檢查驗收。具體 LINE 驗收見本文件「機械化驗收規則」。

## 領域模組

[Domain Module Map](../../src/contexts/domain-map.md#domain-module-map)按能力、語言及不變量索引各 Context 的模型。Domain 維護純規則及狀態，Application 使用具名 Port 取得事實與提交，Contracts 按實際消費者提供公開型別或 Schema，Bootstrap 接合來源用例及交易。模組目錄、交易與集合的粒度分別由用語、競爭與持久化查詢選擇。

實例包括 Project 的收錄模型與已解析 Item 查詢契約、Repository 的單筆 Issue 與關係圖交易、Contract 的合約基準與固定版本證據。資料整合端使用各來源公開契約。Conversation 持有群聊快照的單一寫入；各域的現行責任及協作以來源章程及 Context Map 為準。[Context Map](../../src/contexts/domain-map.md#context-map上下文關係)

### 領域模組的開發基線

Core Foundation 與 A、B 的已交付能力是日常產品開發的基線。依用例選用既有接線。

| 用例需要                       | 現行接線與所有權                                                                                                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 共用身分、資源參照、分頁與版本 | 透過 [Core 公開契約](../../src/core/README.md#公開入口)沿用 `Principal`、`ResourceRef`、游標與事件形狀。來源 Context 解析實際資源與歸屬，依 IAM 評估操作資格並判定業務政策。                                                                                                          |
| 使用者操作                     | 來源 Application 持有具名 Command 或 Query。Routes 驗證傳輸輸入與身分，Bootstrap 綁定可信主體並組裝用例及交易。對外入口沿用 [Operation 契約及清冊](operations.md#傳輸入口與意圖的雙向對照)。                                                                                          |
| 全域清單、搜尋與 Saved View    | Explore 透過 Bootstrap 注入的公開契約組合有界來源讀取。來源依當前觀看者決定可揭露欄位，Explore 回傳續頁與涵蓋狀態，Saved View 套用時重查同一入口。搜尋沿用現行標題查詢。                                                                                                              |
| 事件與通知                     | 來源定義已成立的事實，可靠投遞沿用現有事件接線與交易邊界。Notification 持有收件者狀態，依來源當前資格提供明細、計數與派送。Repository 的 `issue.assigned` 是既有接線實例。[事件訂閱](../../src/bootstrap/events/repository-event-bus.server.ts)                                       |
| 頁面、遠端狀態與即時集合       | Router 持有 URL 與 Search Params，Start 接正式入口。Inbox 與 Dashboard 未讀依觀看者及正規化條件共用 Query options，撤權時取消舊讀取並使受影響結果失效。局部即時需求沿用既有 Snapshot、DB Collection 與 Live Query 的訂閱邊界。[TanStack 原生資料流](tanstack.md#原生資料流與生命週期) |

依變更選用既有 `pnpm check:architecture`、`pnpm typecheck` 及來源用例、Emulator 或瀏覽器案例。A、B 的本機證據與正式雲端 **Blocked** 狀態見[讀取成本與上線驗收](../design/global-resource-views.md#ab-讀取成本與上線驗收)。C、D 依[原定啟用條件](../design/global-resource-views.md#交付順序與啟用條件)推進。Core 擴充、效能重構與新基礎設施須由實測證據及具體用例支持。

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

只有 `app/routes` 解析頁面路由參數與 Search Params，執行 Loader、BeforeLoad 與導覽。Loader 的資料存取依[跨邊界依賴矩陣](#跨邊界依賴矩陣)的 Page Routes 列。預載或重新驗證頁面時可以再次取得待辦清單；將待辦結案須由使用者觸發。從已宣告的 `Route` 讀取推導資料，使用原生 `Link` 和導航函式建立頁面需要的插槽及回呼。帶 `-` 前綴的相鄰路由輔助模組由 TanStack 掃描略過。AST 驗收檢查呈現層的 Router 匯入、具體 Route ID、頁面命名與遷移後的依賴方向。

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

以下規則沿用既有 `pnpm check:architecture`、正式 Build、適用 Runtime 測試及必要回歸；不得將文件新增視為檢查已實作或測試已通過。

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

`../../src/AGENTS.md` · [操作清冊](operations.md) · [架構檢查](../../tests/architecture/architecture.ts) · [TanStack 版本與驗收](tanstack.md)

群組訊息收集能力的依賴、集合歸屬與驗收條件由[群組訊息治理契約](../design/line-group-message-policy.md#驗收)定義。交付該能力時，架構檢查與隔離環境的生命週期驗收須一併納入。

## 變更與驗收

按影響範圍選擇既有具名檢查，保存操作、交易與依賴行為的證據。既有歷史遷移及基準數量由 Git 歷史 保留；不再為每次變更增設平行架構版本或重複清冊。權責切換維持來源業務契約，不因架構描述宣告已驗收。

## Runtime 協作與領域邊界複核

靜態無環僅能證明 import 方向；實際使用的來源 Port、交易與事件訂閱必須另外驗證。跨域協作清冊及 15 個 Context 的現況複核見 [Domain Map](../../src/contexts/domain-map.md#邊界複核)。Bootstrap 既有錯置的修正狀態見 [Bootstrap](../../src/bootstrap/README.md)。
