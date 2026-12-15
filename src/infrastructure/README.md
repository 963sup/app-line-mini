# Infrastructure

提供跨 Context 的技術機制與外部 Adapter。Context 擁有業務語意及公開 Port，Bootstrap 選擇機制並注入依賴。

## Firestore 公開入口

Bootstrap 從 [index.server.ts](index.server.ts) 取得共用 Firestore 實例、交易範圍與 Unit of Work。既有原生交易接線仍受遷移基線限制。

[index.browser.ts](index.browser.ts) 提供即時集合的具名 API。[個人成就](../app/features/account/achievement/achievements.tsx)按需訂閱本人集合，[帳戶存取訊號](../app/features/account/directory/account-access-signal.ts)只提示重新驗權。兩者直接使用所需的 Firestore 入口，保留 Auth 延遲載入。[Repository 視圖](../../docs/design/repository-reactive-views.md)依具名操作重讀。

七個平台的公開能力依執行環境分到這兩個入口。入口只具名再匯出，內部 Adapter 直接依賴實作。唯讀快照、Auth 和獨立 Worker 按需載入。

## 職責矩陣

| 目錄                                       | 所有權                                                | 不負責                                 |
| ------------------------------------------ | ----------------------------------------------------- | -------------------------------------- |
| [http](http/AGENTS.md)                     | 共用請求、回應、中介層及外部 HTTP 技術                | 資源授權、業務操作、路由宣告           |
| [persistence](persistence/README.md)       | 依 Context 分組的持久化 Adapter、投影與交易內資料操作 | 跨域資料所有權、交易組裝               |
| [messaging/event-bus](messaging/README.md) | 事件紀錄、待送與投遞確認                              | 事件業務語意、訂閱業務政策             |
| `messaging/command-bus`                    | 現有命令協調及租約續期                                | Command 業務決策                       |
| [integrations](integrations/README.md)     | 平台 SDK、協定、憑證與執行環境隔離                    | 跨平台業務編排                         |
| `execution`                                | 循序輪詢、空閒間隔及停止後排空當次工作                | 工作選擇、排程政策、持久狀態與重試決策 |

可靠工作須保存可恢復狀態，具名排程依時間基準、重疊、錯過時段與重送條件處理。診斷只記必要且非敏感的操作、耗時或關聯識別，排除憑證、原始私密內容與高基數個資。

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/ast.md) 核對。從資料所有者的公開 Port 追到 Persistence Adapter 與 Bootstrap 接線。平台消費端從 [整合能力矩陣](integrations/README.md#能力矩陣) 找具名入口。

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
  G -->|否| X["核對實際消費者與技術責任"]
```

依主要責任判定，外部平台專屬收件及派送保留在既有平台目錄，不因訊息名稱而強制搬移。

## 公開入口

按技術目錄提供具名實作，Bootstrap 消費 Server Adapter，Feature 僅消費明確公開且 Browser-safe 的介面，Routes 僅使用矩陣允許的具名技術介面。Context Port 由來源公開契約提供；不從 Infrastructure 重新匯出私有業務實作。[Integration 具名入口](integrations/README.md#具名入口) 直接使用 Infrastructure 的 Browser 與 Server 入口；不另設聚合 index，不混合兩種執行環境。

| 責任         | 具名入口與接線                                                                                                                                                        | 驗收路徑                                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| execution    | [輪詢](execution/poll.server.ts) → [LINE worker 啟動入口](../bootstrap/operations/line-messaging/line-worker-entry.server.ts)。Bootstrap 管理程序與工作種類。         | [worker](../../tests/integration/worker.test.ts)                                                                      |
| http         | [上游請求](http/request/upstream.server.ts)供平台 Adapter 使用，[私有 JSON 回應](http/response/private-json.server.ts)供 HTTP handler 使用。                          | [工具協定與取消](../../tests/integration/external-tools.test.ts)                                                      |
| integrations | [平台能力矩陣](integrations/README.md#能力矩陣)列出入口與執行環境。                                                                                                   | 平台契約及模擬驗收                                                                                                    |
| messaging    | [租約續期](messaging/command-bus/lease-heartbeat.server.ts)與 [Repository 事件投遞](messaging/event-bus/repository/repository-event-bus.server.ts)由 Bootstrap 接線。 | [worker](../../tests/integration/worker.test.ts)及[事件重送](../../tests/integration/retry-repository-events.test.ts) |
| 診斷         | 現行診斷留在具名操作。共用日誌或指標入口待有具體接收端與資料契約。                                                                                                    | 依具名操作驗收                                                                                                        |
| persistence  | [Firestore 交易範圍](integrations/firebase-admin/firestore/transaction-scope.server.ts)承接 Core 契約，由 Bootstrap 組裝來源 Adapter。                                | [Context 操作與交易](../../tests/integration/context-activation.test.ts)                                              |
| 排程         | 觸發與存取控制留在[具名內部 HTTP 入口](../routes/api/internal/retry-repository-events/route.ts)，實際重送由事件機制處理。                                             | [事件重送](../../tests/integration/retry-repository-events.test.ts)                                                   |
| 格式驗證     | HTTP 與平台資料形狀由各邊界使用 Valibot 驗證，例如 [CWA 預報](integrations/cwa/forecast.server.ts)。共用技術轉換待具體消費者。                                        | [工具協定](../../tests/integration/external-tools.test.ts)                                                            |

## 命名規範

目錄與檔案採具體機制、平台、資源或 Port 的 kebab-case；型別 PascalCase，函式 camelCase。特權模組使用既有 .server.ts 慣例；瀏覽器用途依 .browser.ts 慣例。不得以副檔名代替實際 Import Protection 與 Bundle 驗證。

## 狀態與快取管理

來源 Context 擁有業務狀態、授權及資料不變量；Persistence Adapter 只依其契約讀寫。跨域強一致由 Bootstrap 注入共用交易範圍，各資料所有者分別讀寫。技術快取、租約、投遞與重送紀錄由對應機制管理，不得當作業務授權事實。Firestore transaction callback 不執行不可回滾外部副作用；依既有可靠交付機制處理提交後效果與重送。

## 開發範例

現有 [Repository Event Bus](messaging/event-bus/repository/repository-event-bus.server.ts) 與 [LINE 持久收件匣](integrations/line/messaging/inbox/inbox.server.ts) 各自負責交付；[租約續期](messaging/command-bus/lease-heartbeat.server.ts) 負責計時、序列化續期及停止。[交易範圍](../core/transaction/scope.ts) 由 Core 定義。新增持久化操作時先定位來源 Port，再使用對應 persistence/<context> Adapter，由 Bootstrap 注入；新增 LINE 能力先查平台公開面與實際消費者，不安裝重複 SDK。

## 驗收

按 Adapter 所實作的 Port 驗證解析、失敗及取消。持久化與交付機制變更以隔離 Emulator 核對版本、回滾與重送。外部協定先用平台模擬器核對，平台行為按各整合指南驗收。
