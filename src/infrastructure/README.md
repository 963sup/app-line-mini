# Infrastructure

提供跨 Context 的技術機制與外部 Adapter。Context 擁有業務語意及公開 Port，Bootstrap 選擇機制並注入依賴。

本文件細化現行 [架構規範](../../docs/development/architecture.md) 與各目錄 AGENTS.md，不取代其限制。[V2](../../docs/development/architecture-change-v2.md) 為目標架構；未完成遷移及驗收的規則不得自動生效。

## 目錄結構

```text
infrastructure/
├── execution/  # 可停止的循序輪詢
├── http/
├── integrations/  # cwa / firebase / google-maps / line / openai
├── messaging/  # event-bus / command-bus / message-bus
├── observability/  # 預留，尚無正式實作
├── persistence/  # 依來源 Context 分組
├── scheduling/  # 預留，尚無正式實作
└── schema/  # 預留，尚無正式實作
```

以上為本次基準的實際第一層目錄。預留目錄維持僅有指引；存在具體消費者、技術責任與測試需求才新增實作。平台細節見 [integrations/README.md](integrations/README.md)。

## 職責矩陣

| 目錄                                 | 所有權                                                | 不負責                                 |
| ------------------------------------ | ----------------------------------------------------- | -------------------------------------- |
| [http](http/AGENTS.md)               | 共用請求、回應、中介層及外部 HTTP 技術                | 資源授權、業務操作、路由宣告           |
| [persistence](persistence/AGENTS.md) | 依 Context 分組的持久化 Adapter、投影與交易內資料操作 | 跨域資料所有權、交易組裝               |
| `messaging/event-bus`                | 事件紀錄、待送與投遞確認                              | 事件業務語意、訂閱業務政策             |
| `messaging/command-bus`              | 現有命令協調及租約續期                                | Command 業務決策                       |
| `messaging/message-bus`              | 預留通用訊息交付                                      | 取代既有 Event Bus 或 LINE 收件／派送  |
| `integrations`                       | 平台 SDK、協定、憑證與執行環境隔離                    | 跨平台業務編排                         |
| `schema`                             | 預留技術 schema 轉換                                  | 不得以預留分類取代既有來源責任         |
| `execution`                          | 循序輪詢、空閒間隔及停止後排空當次工作                | 工作選擇、排程政策、持久狀態與重試決策 |
| `scheduling`                         | 預留共用排程機制                                      | 不得以預留分類取代既有來源責任         |
| `observability`                      | 預留日誌及指標整合                                    | 不得以預留分類取代既有來源責任         |

預留分類待實際消費需求成立才建立實作。可靠工作須保存可恢復狀態，具名排程依時間基準、重疊、錯過時段與重送條件處理。診斷只記必要且非敏感的操作、耗時或關聯識別，排除憑證、原始私密內容與高基數個資。

## 靜態依賴

```mermaid
flowchart TD
  subgraph CONSUMERS["指定消費者"]
    BOOT["bootstrap/ · 組裝"]
    RPC["routes/ · 具名傳輸介面"]
    FEATURE["app/features/"]
  end
  subgraph INFRA["infrastructure/"]
    HTTP["http/"]
    EXEC["execution/"]
    PERSIST["persistence/"]
    subgraph MSG["messaging/"]
      EVENT["event-bus/"]
      COMMAND["command-bus/"]
      MESSAGE["message-bus/ · 預留"]
    end
    subgraph INT["integrations/"]
      SERVER["具名 Server Adapter"]
      BROWSER["公開 Browser Adapter"]
      FIREBASE["Firebase 基礎設施"]
    end
    subgraph RESERVED["其他預留能力"]
      SCHEMA["schema/"]
      SCHED["scheduling/"]
      OBS["observability/"]
    end
  end
  subgraph CONTRACTS["公開契約與基礎"]
    PORT["contexts/ · 公開 Port / 資料協定"]
    CORE["core/"]
    ENV["environments/ · 依 Runtime"]
    SDK["外部 SDK"]
  end
  BOOT --> PERSIST
  BOOT --> EXEC
  BOOT --> EVENT
  BOOT --> COMMAND
  BOOT --> SERVER
  RPC --> HTTP
  RPC -->|具名傳輸入口| SERVER
  FEATURE --> BROWSER
  PERSIST --> PORT
  PERSIST --> FIREBASE
  SERVER --> PORT
  SERVER --> HTTP
  SERVER --> ENV
  SERVER --> SDK
  BROWSER --> SDK
  PERSIST --> CORE
  EVENT --> CORE
  COMMAND --> CORE
  FIREBASE --> SDK
  FIREBASE --> ENV
```

箭頭表示允許的主要靜態匯入，不是 Runtime 呼叫順序。subgraph 不授權組內任意依賴。Firebase 節點含不同 Runtime 的公開入口，不允許 Browser 使用 Admin。SDK 節點為套件依賴；網路協定不當作 import。預留節點不表示已有實作。

## 依賴白名單

| 匯入來源               | 允許依賴                                                     | 禁止或限制                                          |
| ---------------------- | ------------------------------------------------------------ | --------------------------------------------------- |
| http/                  | 具名傳輸原語、必要的 Core／環境、現行公開技術介面            | 不引入業務政策或 Routes                             |
| execution/             | Node.js 原生執行原語                                         | Bootstrap 依具名 Server 入口注入工作及停止訊號      |
| persistence/<context>/ | 來源公開 persistence 契約、Core、Firebase 基礎設施、必要環境 | 禁止跨所有者直接存取集合、私有 Domain／Application  |
| messaging/             | 公開訊息與交易協定、具名本層技術介面                         | 不直接匯入訂閱者用例；Bootstrap 接線                |
| integrations/          | 公開 Port、環境、HTTP、必要 SDK 與具名本層技術               | 不引入 App、Routes、Bootstrap；隔離 Server／Browser |
| 預留目錄               | 目前無正式匯入或執行入口                                     | 首次實作須核對父層架構及具體消費者                  |

MUST 依解析後的來源與目標路徑、公開入口、型別匯入、再匯出、動態匯入及循環檢查判定。未明確允許的跨邊界依賴不得新增。Infrastructure 不得反向匯入 Bootstrap、Routes、App 或 Context 私有實作；SDK 例外依各平台指引。

## 內部構件分類

| 構件                            | 安置規則                                                           |
| ------------------------------- | ------------------------------------------------------------------ |
| Adapter                         | 依提供能力的技術與消費 Port 安置；實作來源契約，不重新定義業務模型 |
| Mapper / Codec                  | 與 Adapter 同責任；純轉換與特權 I/O 隔離                           |
| Client / Configuration          | integrations/<platform>；環境值經 environments 取得                |
| Request / Response / Middleware | http/ 下既有具名分類                                               |
| Event Delivery / Lease          | messaging 的具名 bus；業務事件契約歸 Context                       |
| Transaction                     | 共用範圍契約歸 Core，資料操作歸 persistence，跨域組裝歸 Bootstrap  |

不建立巨型通用 Adapter、Repository Base Class、DI Container 或逐一轉送所有 SDK 方法的 Wrapper。單一構件足以表達責任時不拆目錄。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增構件"] --> A{"業務政策或 Port 定義？"}
  A -->|是| CT["來源 Context / Core 通用契約"]
  A -->|否| B{"具名用例、跨域交易或訂閱組裝？"}
  B -->|是| BOOT["bootstrap/"]
  B -->|否| C{"路由或傳輸入口？"}
  C -->|是| R["routes/"]
  C -->|否| D{"來源資料持久化？"}
  D -->|是| P["persistence/"]
  D -->|否| E{"事件、命令或訊息交付？"}
  E -->|是| M["messaging/"]
  E -->|否| F{"外部平台協定或 SDK？"}
  F -->|是| I["integrations/"]
  F -->|否| G{"共用 HTTP 機制？"}
  G -->|是| H["http/"]
  G -->|否| X["核對具體需求及預留能力"]
```

依主要責任判定，外部平台專屬收件及派送保留在既有平台目錄，不因訊息名稱而強制搬移。

## 公開入口

按技術目錄提供具名實作，Bootstrap 消費 Server Adapter，Feature 僅消費明確公開且 Browser-safe 的介面，Routes 僅使用矩陣允許的具名技術介面。Context Port 由來源公開契約提供；不從 Infrastructure 重新匯出私有業務實作。按需提供 index.ts，不新增聚合所有特權與瀏覽器能力的 barrel。

| 目錄          | 具名入口與接線                                                                                                                                                                              | 驗收路徑                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| execution     | [輪詢](execution/poll.server.ts) → [LINE worker 啟動入口](../bootstrap/operations/line-messaging/line-worker-entry.server.ts)。Bootstrap 管理程序與工作種類。                               | [worker](../../tests/integration/worker.test.ts)                                                                      |
| http          | [上游請求](http/request/upstream.server.ts)供平台 Adapter 使用，[私有 JSON 回應](http/response/private-json.server.ts)供 HTTP handler 使用。                                                | [工具協定與取消](../../tests/integration/external-tools.test.ts)                                                      |
| integrations  | [平台能力矩陣](integrations/README.md#能力矩陣)列出入口與執行環境。                                                                                                                         | 平台契約及模擬驗收                                                                                                    |
| messaging     | [租約續期](messaging/command-bus/lease-heartbeat.server.ts)與 [Repository 事件投遞](messaging/event-bus/repository/repository-event-bus.server.ts)由 Bootstrap 接線。message-bus 保留預留。 | [worker](../../tests/integration/worker.test.ts)及[事件重送](../../tests/integration/retry-repository-events.test.ts) |
| observability | 現行診斷留在具名操作。共用日誌或指標入口待有具體接收端與資料契約。                                                                                                                          | 依具名操作驗收                                                                                                        |
| persistence   | [Firestore 交易範圍](integrations/firebase/admin/firestore/transaction-scope.server.ts)承接 Core 契約，由 Bootstrap 組裝來源 Adapter。                                                      | [Context 操作與交易](../../tests/integration/context-activation.test.ts)                                              |
| scheduling    | 觸發與存取控制留在[具名內部 HTTP 入口](../routes/api/internal/retry-repository-events/route.ts)，實際重送由事件機制處理。                                                                   | [事件重送](../../tests/integration/retry-repository-events.test.ts)                                                   |
| schema        | HTTP 與平台資料形狀由各邊界使用 Valibot 驗證，例如 [CWA 預報](integrations/cwa/forecast.server.ts)。共用技術轉換待具體消費者。                                                              | [工具協定](../../tests/integration/external-tools.test.ts)                                                            |

## 命名規範

目錄與檔案採具體機制、平台、資源或 Port 的 kebab-case；型別 PascalCase，函式 camelCase。特權模組使用既有 .server.ts 慣例；瀏覽器用途依 .browser.ts 慣例。不得以副檔名代替實際 Import Protection 與 Bundle 驗證。

## 狀態與快取管理

來源 Context 擁有業務狀態、授權及資料不變量；Persistence Adapter 只依其契約讀寫。跨域強一致由 Bootstrap 注入共用交易範圍，各資料所有者分別讀寫。技術快取、租約、投遞與重送紀錄由對應機制管理，不得當作業務授權事實。Firestore transaction callback 不執行不可回滾外部副作用；依既有可靠交付機制處理提交後效果與重送。

## Mini App 帳戶與查詢

Firebase Client SDK／Admin SDK 依 [Firebase 整合](integrations/firebase/README.md) 分離；LINE 驗證、LIFF 與 Messaging 依 [LINE 整合](integrations/line/README.md) 接入。Account 保有外部身分映射，Session 沿用既有協定，IAM 與來源用例判定授權。具名 Browser Snapshot 等既有直接讀取例外須受 Security Rules 與明確所有權限制，不因新增 SDK 擴大直連。不得信任瀏覽器提交的未驗證身分或將服務端憑證輸出至瀏覽器。

## 錯誤處理

Adapter 保留技術失敗原因與可診斷資訊，依既有 Port 契約及根層錯誤規範回傳；不自行決定業務拒絕或 HTTP 狀態政策。HTTP 共用映射留在 http/；UI 回饋歸 app/feedback。重試依協定、冪等性與副作用決定，不能將所有失敗視為可重試。日誌與錯誤回傳不得洩漏憑證、個資及敏感內容。

## 開發範例

現有 [Repository Event Bus](messaging/event-bus/repository/repository-event-bus.server.ts) 與 [LINE 持久收件匣](integrations/line/messaging/inbox/inbox.server.ts) 各自負責交付；[租約續期](messaging/command-bus/lease-heartbeat.server.ts) 負責計時、序列化續期及停止。[交易範圍](../core/transaction/scope.ts) 由 Core 定義。新增持久化操作時先定位來源 Port，再使用對應 persistence/<context> Adapter，由 Bootstrap 注入；新增 LINE 能力先查平台公開面與實際消費者，不安裝重複 SDK。

## 機械化驗收

| 檢查                          | 通過條件                                             |
| ----------------------------- | ---------------------------------------------------- |
| pnpm check:architecture       | 公開 Port、集合所有權、AST 邊界、循環及 Runtime 隔離 |
| pnpm typecheck                | Port 與 Adapter 型別一致                             |
| pnpm build；pnpm check:bundle | 瀏覽器可達依賴與正式 Bundle 隔離                     |
| 受影響 Node／Emulator 測試    | 資料版本、交易回滾、重送、冪等性及失敗情境           |
| 平台模擬器與契約測試          | 平台輸入輸出、驗簽、權限及恢復；真實平台必要時另驗收 |

AST 不足以證明業務政策及外部協定行為；必須以來源審查與 Runtime 測試補足。

## 驗收

手寫與生成程式共用 pnpm check:architecture。跨域資料所有權、交易提交、事件重送及消費者冪等性透過既有整合測試驗收。依 [架構規範](../../docs/development/architecture.md#runtime-與驗收) 執行受影響測試，重大跨層改動、發布完整驗收或明確要求時使用 pnpm verify；日常按 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口) 選測。
