# Infrastructure

## 路徑責任總覽

技術機制不裁定業務資格；共用原生交易執行器，外部副作用在提交後執行。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Infrastructure · 技術 Adapter"]
    Root --> N1["integrations · Firebase／LINE／Google Maps 等平台"]
    Root --> N2["persistence · 來源 Port 實作"]
    Root --> N3["messaging · 可靠投遞"]
    Root --> N4["http · 傳輸機制"]
    Root --> N5["execution · 程序生命週期"]
    Root --> N6["公開 browser／server 入口"]
```

提供跨 Context 的技術機制與外部 Adapter。Context 擁有業務語意及公開 Port，Bootstrap 選擇機制並注入依賴。

## Firestore 公開入口

[服務端](index.server.ts) 提供 Firestore、Scope 與 Unit of Work，原生交易只由[執行器](integrations/firebase-admin/firestore/unit-of-work.server.ts)開啟。App 直接使用 [Firebase Web 具名模組](integrations/firebase/client/firestore/)。[個人成就](../app/features/account/achievement/achievements.tsx)訂閱本人集合，[存取訊號](../app/features/account/directory/account-access-signal.ts)只觸發驗權，[Repository 視圖](../../docs/design/repository/reactive-views/README.md)以具名操作重讀。Auth、唯讀快照與 Worker 按需載入。

## 職責矩陣

| 目錄                                       | 所有權                                                | 不負責                                 |
| ------------------------------------------ | ----------------------------------------------------- | -------------------------------------- |
| [http](http/README.md)                     | 共用請求、回應、中介層及外部 HTTP 技術                | 資源授權、業務操作、路由宣告           |
| [persistence](persistence/README.md)       | 依 Context 分組的持久化 Adapter、投影與交易內資料操作 | 跨域資料所有權、交易組裝               |
| [messaging/event-bus](messaging/README.md) | 事件紀錄、待送與投遞確認                              | 事件業務語意、訂閱業務政策             |
| `messaging/command-bus`                    | 現有命令協調及租約續期                                | Command 業務決策                       |
| [integrations](integrations/README.md)     | 平台 SDK、協定、憑證與執行環境隔離                    | 跨平台業務編排                         |
| [execution](execution/poll.server.ts)      | 循序輪詢、空閒間隔及停止後排空當次工作                | 工作選擇、排程政策、持久狀態與重試決策 |

可靠工作須保存可恢復狀態，具名排程依時間基準、重疊、錯過時段與重送條件處理。診斷只記必要且非敏感的操作、耗時或關聯識別，排除憑證、原始私密內容與高基數個資。

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/verification/ast.md) 核對。從資料所有者的公開 Port 追到 Persistence Adapter 與 Bootstrap 接線。平台消費端從 [整合能力矩陣](integrations/README.md#能力矩陣) 找具名入口。

不建立巨型通用 Adapter、Repository Base Class、DI Container 或逐一轉送所有 SDK 方法的 Wrapper。單一構件足以表達責任時不拆目錄。

## 唯一判定原則

按主要責任與所有權判定，不按 SDK、檔名或呼叫者判定。先排除來源業務規則（Context）、共用業務協定（Core）、組裝（Bootstrap）及傳輸入口（Routes），再使用下表。

| 責任交界                   | 唯一判定原則                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| integrations / persistence | 原生 SDK、交易執行與平台協定歸 integrations；來源 Context Port 的資料映射、查詢及持久化歸 persistence，即使實作依賴特定資料庫。 |
| integrations / messaging   | 平台專屬收件、派送及接受證據歸 integrations；平台無關的交付協調、租約續期與可靠投遞歸 messaging。                               |
| execution / messaging      | 程序輪詢、停止與排空歸 execution；交付租約、重送及完成確認歸 messaging。                                                        |
| infrastructure / bootstrap | 技術機制歸 infrastructure；具名用例、依賴、交易與工作種類的組裝歸 bootstrap。                                                   |
| infrastructure / contexts  | 外部協定與資料形狀驗證歸 infrastructure；來源事實、業務資格、政策及不變量歸 contexts。                                          |
| http / integrations        | 共用 HTTP 單次請求、期限、取消及資料上限歸 http；平台認證、狀態解讀及安全重送歸 integrations。                                  |

依賴方向：HTTP 與 execution 不依賴 Provider、Persistence 或 Messaging；Integrations 不依賴來源 Persistence Adapter。Messaging 可使用原生交易，平台 Adapter 可使用共用交付機制；不得因此形成模組循環。由具名入口追到實作與驗收，不新增轉匯層。

## 公開入口

[具名入口](integrations/README.md#具名入口)分隔 Browser 與 Server，不新增其他聚合 index 或轉匯私有業務實作。Bootstrap 注入 Server Adapter，Feature 限公開的瀏覽器能力，Routes 遵循依賴矩陣。

| 責任         | 具名入口與接線                                                                                                                                                                                                                                       | 驗收路徑                                                                                                              |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| execution    | [輪詢](execution/poll.server.ts) → [LINE worker 啟動入口](../bootstrap/operations/line-messaging/line-worker-entry.server.ts)。Bootstrap 管理程序與工作種類。                                                                                        | [worker](../../tests/integration/worker.test.ts)                                                                      |
| http         | [上游請求](http/request/upstream.server.ts)供平台 Adapter 使用，[私有 JSON 回應](http/response/private-json.server.ts)供 HTTP handler 使用。                                                                                                         | [工具協定與取消](../../tests/integration/external-tools.test.ts)                                                      |
| integrations | [平台能力矩陣](integrations/README.md#能力矩陣)列出入口與執行環境。                                                                                                                                                                                  | 平台契約及模擬驗收                                                                                                    |
| messaging    | [租約續期](messaging/command-bus/lease-heartbeat.server.ts)由 LINE 命令處理器使用；[Repository 事件投遞](messaging/event-bus/repository/repository-event-bus.server.ts)由 Bootstrap 接線。                                                           | [worker](../../tests/integration/worker.test.ts)及[事件重送](../../tests/integration/retry-repository-events.test.ts) |
| 診斷         | 現行診斷留在具名操作。共用日誌或指標入口待有具體接收端與資料契約。                                                                                                                                                                                   | 依具名操作驗收                                                                                                        |
| persistence  | [Firestore 交易範圍](integrations/firebase-admin/firestore/transaction-scope.server.ts)承接 Core 契約，由 Bootstrap 組裝來源 Adapter。                                                                                                               | [Context 操作與交易](../../tests/integration/context-activation.test.ts)                                              |
| 排程         | [HTTP 入口](../routes/api/internal/retry-repository-events/route.ts)經[排程驗證](../adapters/in/maintenance.server.ts)後才配置工作。[單輪執行](execution/poll.server.ts)匯總獨立工作、排入摘要，再循序取至多 20 筆派送。重送資格與結果由各來源判斷。 | [事件重送](../../tests/integration/retry-repository-events.test.ts)                                                   |
| 格式驗證     | HTTP 與平台資料形狀由各邊界使用 Valibot 驗證，例如 [CWA 預報](integrations/cwa/forecast.server.ts)。共用技術轉換待具體消費者。                                                                                                                       | [工具協定](../../tests/integration/external-tools.test.ts)                                                            |

## 命名規範

目錄與檔案採具體機制、平台、資源或 Port 的 kebab-case；型別 PascalCase，函式 camelCase。特權模組使用既有 .server.ts 慣例；瀏覽器用途依 .browser.ts 慣例。不得以副檔名代替實際 Import Protection 與 Bundle 驗證。

## 狀態與快取管理

[交易與投遞](messaging/README.md) · [快照與交易範圍](persistence/README.md)

來源 Context 持有業務狀態、授權與資料不變量。Persistence 依契約讀寫，技術快取、租約及投遞紀錄均不能授權。

## 開發範例

[Repository Event Bus](messaging/event-bus/repository/repository-event-bus.server.ts) 與 [LINE 收件匣](integrations/line/messaging/inbox/inbox.server.ts) 各自交付。[租約心跳](messaging/command-bus/lease-heartbeat.server.ts)管理計時、序列續期與停止。[交易範圍](../core/transaction/scope.ts)由 Core 定義。新增能力先查消費 Port，沿用既有 SDK。

## 驗收

依[驗收案例](#spec-驗收案例)按 Adapter 所實作的 Port 驗證解析、失敗及取消。持久化與交付機制變更以隔離 Emulator 核對版本、回滾與重送。外部協定先用平台模擬器核對，平台行為按各整合指南驗收。

<a id="architecture"></a>

## 架構與責任

### 責任與依賴

- 瀏覽器功能（App）：使用具名訂閱；Bootstrap（Server）：注入交易與讀取能力；Firebase Web 具名模組（Firebase Web）：集合與訊號訂閱。
- Firebase Admin 具名入口（Server）：Unit of Work 與唯讀快照；Firestore（資料庫）：快照與原子提交；runFirestoreTransaction（Firebase Admin）：唯一原生交易入口。
- 瀏覽器功能 → Firebase Web 具名模組：訂閱；Bootstrap → Firebase Admin 具名入口：組裝；Firebase Admin 具名入口 → runFirestoreTransaction：執行。
- Firebase Web 具名模組 → Firestore：監聽；runFirestoreTransaction → Firestore：交易。

[服務端入口](index.server.ts) · [交易執行器](integrations/firebase-admin/firestore/unit-of-work.server.ts) · [瀏覽器模組](integrations/firebase/client/firestore/)

[本層職責矩陣](README.md) · [跨層依賴](../../docs/development/architecture.md) · [設計取捨](#spec-設計決策)

<a id="architecture-輪詢生命週期"></a>

### 輪詢生命週期

[Bootstrap](../bootstrap/operations/line-messaging/line-worker-entry.server.ts) 注入工作與停止訊號。[輪詢器](execution/poll.server.ts)只取消空閒計時，進行中的工作仍須完成或將錯誤傳回呼叫端。

初始 → Check；Check → Stopped : Stop requested；Check → Polling : Active；Polling → Check : Work completed, recheck stop signal；Polling → Idle : No work and still active；Polling → Stopped : No work and stop requested；Idle → Stopped : Stop requested；Idle → Check : Idle timer elapsed；Polling → Failed : Poll throws；Failed → 終止；Stopped → 終止。

## 驗收規格

### 使用需求

操作失敗或收到更新時，使用者應能從來源重讀判斷結果，避免重複副作用。 範圍見[本層責任](#architecture)。

<a id="spec-驗收案例"></a>

### 驗收案例

依[驗收指南](../../docs/development/workflow/pnpm.md)選擇適用入口。

- R1：撤權後收到存取訊號 → 重新驗權後拒絕；訊號不授予權限；R2：外部寫入逾時 → 有可核對的結果？；有可核對的結果？ （有）→ 依供應商證據確認接受或拒絕。
- 有可核對的結果？ （無）→ 協定允許且可安全重放？；協定允許且可安全重放？ （否）→ 維持未確認，送出仍一次，等待對帳；協定允許且可安全重放？ （是）→ 依協定沿用原意圖與識別重試 → 有可核對的結果？。

### 延伸驗證

- [交易執行器](integrations/firebase-admin/firestore/unit-of-work.server.ts)在排入部分寫入後拋錯，交易外重讀須逐筆符合原值與存在性。重試不得沿用上次 scope。見[並行與回滾](../../tests/integration/firebase-transaction-boundary.test.ts)。
- [收件匣](persistence/repository/firestore/inbox.server.ts)按固定時間分頁，仍依當前授權過濾。見[收件匣驗收](../../tests/integration/notification-inbox.test.ts)。
- [事件投遞](messaging/README.md)失敗保留待送工作，診斷不得洩漏例外內容。見[成就重送](../../tests/integration/issue-achievement.test.ts)。
- [輪詢](#architecture-輪詢生命週期)停止時打斷空閒等待，工作失敗須傳播。見[Worker](../../tests/integration/worker.test.ts)。
- [HTTP](http/README.md#provider-http)的拒絕、取消與讀取上限見[外部工具](../../tests/integration/external-tools.test.ts)。[Telegram](integrations/telegram/README.md)先驗密再讀取，未確認仍保留認領。見[協定](../../tests/contract/telegram.test.ts)與[收據](../../tests/integration/telegram-receipts.test.ts)。
- [靜態依賴](../../tests/architecture/architecture.ts)與[平台邊界](../../tests/contract/provider-boundaries.test.ts)核對入口，建置後另跑[瀏覽器輸出檢查](../../tests/integration/client-bundle.ts)核對實際產物。

<a id="spec-設計決策"></a>

### 設計決策

存取訊號可能晚於撤權。Repository 視圖先重新驗權，再以具名操作重讀。
