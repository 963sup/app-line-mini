# Bootstrap

依實際用例接線。Bootstrap 是服務端唯一 Composition Root，負責具名操作、依賴注入、事件訂閱及跨域交易組裝，不成為新的業務事實所有者。[現行架構](../../docs/development/architecture.md) · `AGENTS.md`

## 目錄結構

```text
bootstrap/
├── index.server.ts
├── operations/
│   ├── access/
│   ├── account/
│   ├── activity/
│   ├── automation/
│   ├── content/
│   ├── contract/
│   ├── explore/
│   ├── finance/
│   ├── iam/
│   ├── interaction/
│   ├── issue/
│   ├── knowledge/
│   ├── line-identity/
│   ├── line-messaging/
│   ├── notification/
│   ├── project/
│   ├── repository-events/
│   ├── repository/
│   ├── rich-menu/
│   ├── schedule/
│   └── tools/
├── dependencies/
│   ├── account/
│   ├── contract/
│   ├── iam/
│   ├── notification/
│   ├── project/
│   └── repository/
└── events/
    └── repository-event-bus.server.ts
```

以上為現有目錄及根入口摘要。操作依 Context、業務模組或具名跨域用例分組，LINE 等平台操作分組不代表新增 Context。按實際消費需求建立接線，不預建通用 DI Container、Service Locator 或新的組裝根。

## 職責矩陣

| 構件            | 所有權                                           | 不負責                                    |
| --------------- | ------------------------------------------------ | ----------------------------------------- |
| index.server.ts | 跨入口共用 Principal 驗證入口及必要型別          | 巨型全庫 barrel、具體授權政策             |
| operations/     | 具名操作、來源用例與 Port 接線                   | 業務不變量、傳輸格式的新所有權            |
| dependencies/   | 依賴提供者、跨域交易與資料所有者 Adapter 協作    | 單域持久化實作、直接讀寫其他 Context 集合 |
| events/         | 來源事件、已組裝 Handler 與 Event Bus 的訂閱接線 | 定義業務事件、決定業務效果或實作投遞機制  |

## 靜態依賴

依 [現行靜態依賴矩陣](../../docs/development/architecture.md#靜態依賴)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/ast.md) 核對。從傳輸入口所呼叫的具名操作往下追查來源用例、Port、交易與 Adapter。提交後的事件接線從 `events/` 開始。

## 內部構件分類

| 構件                               | 安置                                                                                                                   |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Operation composition              | operations/ 所屬用例，組裝 Actor、用例及 Port                                                                          |
| Dependency provider                | dependencies/ 所屬 Context 或跨域能力                                                                                  |
| Transaction composition            | dependencies/；建立或傳遞共同交易範圍                                                                                  |
| Event subscription                 | events/；來源事件與消費 Handler 接線                                                                                   |
| Principal boundary                 | [index.server.ts](index.server.ts) 與 [operations/account/principal.server.ts](operations/account/principal.server.ts) |
| 技術 Adapter                       | Infrastructure                                                                                                         |
| 業務 Command、Query、Event Handler | 來源 Context Application                                                                                               |

保留現有具名操作，不為單一依賴建立多餘工廠或 wrapper。若現有操作混合傳輸、業務判斷與技術接線，按責任逐步分離，維持既有契約與正式入口行為。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增構件"] --> A{"具體業務規則或不變量？"}
  A -->|是| CT["來源 Context"]
  A -->|否| B{"平台 SDK、持久化或投遞實作？"}
  B -->|是| I["Infrastructure"]
  B -->|否| C{"HTTP/RPC 傳輸映射？"}
  C -->|是| R["Routes"]
  C -->|否| D{"事件訂閱註冊？"}
  D -->|是| E["events/"]
  D -->|否| F{"依賴提供或跨域交易接線？"}
  F -->|是| P["dependencies/"]
  F -->|否| G{"具名用例組裝？"}
  G -->|是| O["operations/"]
  G -->|否| H["核對既有 Principal 入口或重新判定責任"]
```

先追蹤正式入口、來源用例、實際消費者及資料所有權。只有接線責任歸 Bootstrap；跨域不變量與業務流程仍由具名來源用例持有。

## 公開入口

| 入口                                                                           | 指定消費者與用途                                           |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| [index.server.ts](index.server.ts)                                             | 正式服務端入口；withPrincipal、Principal 型別              |
| operations/ 具名 .server.ts                                                    | 對應 HTTP/RPC、Webhook、Worker、排程及其他已登記服務端入口 |
| dependencies/ 具名 provider                                                    | Bootstrap 內部組裝及現有指定消費者                         |
| [events/repository-event-bus.server.ts](events/repository-event-bus.server.ts) | repositoryEventBus；Repository 事件接線                    |

新增公開操作先核對[操作清冊](../../docs/development/operations.md)與[操作契約](../core/operation/README.md)。保留已發布 Operation ID、RPC ID、HTTP 路徑、身分及結果格式。禁止為方便匯入而擴大根 barrel。

直接 Tools 在同一交易取得 Repository 的完整讀權、Owner 資格與歸屬世代，再組裝來源用例及資料 Adapter。Project、Schedule、Content 與 Finance 判定各自讀寫資格及記錄有效性，Routes 持有 RPC 組合格式。[Tools 操作](operations/tools/native.server.ts) · [RPC](../routes/functions/tools/native.functions.ts)

## 命名規範

目錄與檔案採 kebab-case；組裝檔案依既有 .server.ts 命名，函式採 camelCase，型別採 PascalCase。沿用來源 Context 的業務詞根、具名操作及依賴角色，不使用無法辨識用途的 generic service、manager 或 helper 作為新入口。技術平台名稱只用於實際平台接線。

## 依賴生命週期與一致性管理

| 責任       | 處理原則                                                   |
| ---------- | ---------------------------------------------------------- |
| Principal  | 正式入口使用既有驗證機制；系統工作使用具名可信執行上下文   |
| 用例依賴   | 依實際消費者注入公開 Port，避免隱藏全域依賴                |
| 交易       | 必須強一致時共用交易範圍，各資料所有者 Adapter 分別讀寫    |
| 事件       | 註冊來源事件與消費者；可靠投遞由既有 Bus 及投遞紀錄管理    |
| 外部副作用 | 不在可重試 Firestore transaction callback 執行不可回滾操作 |

```mermaid
sequenceDiagram
  participant E as 正式入口
  participant O as Bootstrap Operation
  participant D as Dependency Provider
  participant A as Context A Application
  participant B as Context B 公開能力
  E->>O: 已驗證身分或具名系統上下文與輸入
  O->>D: 組裝必要依賴
  D-->>O: 注入 Port 與適用交易範圍
  O->>A: 執行具名用例
  A->>B: 經已注入 Port 使用來源能力
  B-->>A: 來源結果
  A-->>O: 業務結果
  O-->>E: 結果
```

Runtime 呼叫不表示 A 靜態匯入 B 的私有用例。跨域交易失敗須依契約回滾；事件重送與外部結果未確認依實際投遞協定處理。Bootstrap 不建立第二套業務授權、Session 或交易模型。

## LINE、Webhook 與背景工作接線

Repository 寫入與排程共用事件接線。排程入口協調 Repository 事件重送、Account 身分清理及 LINE outbox 派送。Firebase 管理操作維持環境隔離，Webhook、Worker 及排程依正式入口選用 LINE 能力。

LINE SDK 與平台協定歸 Infrastructure；帳戶映射、群組治理、派送資格依 Account、Interaction、Notification 等來源政策，IAM 依可信 Principal 授權。保留現有 Token Exchange 與 Firebase Session 分離、Webhook Route → Bootstrap → LINE 驗簽 Adapter 接線；驗簽成功後才分派或持久收件。即時 Reply、Push、Service Message 分別遵循既有協定與重試政策，不將所有外部操作套用同一重試策略。排程與 Worker 不得繞過來源用例的業務資格及資料所有權。具體變更依 [架構](../../docs/development/architecture.md) 與 `../infrastructure/integrations/line/AGENTS.md`。

## 開發範例

| 需求                            | 安置                                                   |
| ------------------------------- | ------------------------------------------------------ |
| HTTP/RPC 共用 Principal         | index.server.ts                                        |
| Repository 建立或移轉接線       | operations/repository/                                 |
| Account 與 IAM 跨域交易依賴     | dependencies/account/、dependencies/iam/，依具名所有者 |
| IssueClosed 訂閱接線            | events/repository-event-bus.server.ts                  |
| LINE Token Exchange             | operations/line-identity/；技術驗證由 LINE Integration |
| LINE Webhook 接線               | operations/line-messaging/                             |
| 業務不變量或 Firestore 單域讀寫 | 來源 Context 或資料所有者 Adapter，不放 Bootstrap      |

範例為現有目錄與責任定位，不宣告所有 變更已完成。

## 驗收

從具名操作的正式入口核對成功、拒絕和回應。交易變更用隔離 Emulator 驗證提交、版本競爭及回滾。事件接線另驗證訂閱者失敗、重送與恢復。

共同命令與選測範圍見 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口)。

## 現行責任修正

原 dependencies/*/firestore 中的來源資料 Adapter 已移入 [Infrastructure Persistence](../infrastructure/persistence/README.md)，保留既有 provider 的具名接線路徑，不改發布契約或資料模型。Repository、Project、Account、IAM、Content、Contract、Notification 的跨所有者能力透過明確的 callback 注入，持續使用原 TransactionScope；禁止 Bootstrap 直接操作集合及文件。Repository Workflow 的讀取及重試編排由來源 Application 持有，IAM 邀請命令也由 Application 接受 Adapter 提供的交易 Port。

此修正處理持久化錯置與相關執行期接線，不宣稱所有 operations/ 的業務編排或各 Adapter 內既有政策已完成逐一抽離。剩餘責任依 [Domain Map 邊界複核](../contexts/domain-map.md#邊界複核) 的實際業務不變量及驗收逐項處理。

LINE 群組交互的去重、結果紀錄及回覆工作由 Interaction 用例決定；Conversation 持有附件政策、摘要週期及確認工具動作，Project、Schedule 分別持有直接待辦與行程的命令判斷，Repository 持有 Issue 關閉後通知選擇。Bootstrap 注入既有來源 Port 與交易範圍，不重新定義這些決策。具名命令的動態驗收及尚未結案的責任見 [用例語意複核](../../docs/development/use-case-semantic-review.md)。

## 共用交易執行入口

依現行交易治理規範，新交易入口組裝 [Core UnitOfWork](../core/transaction/unit-of-work.ts) 與各來源 Port。Points 由 [具名 provider](dependencies/points/points.server.ts) 選擇 Adapter，來源 [Application](../contexts/points/application/commands/ledger/operate-points.ts) 決定交易範圍及積分政策；[Firestore UnitOfWork](../infrastructure/integrations/firebase/admin/firestore/unit-of-work.server.ts) 執行原生交易。舊接線依 [遷移基線](../../tests/architecture/bootstrap-transaction-baseline.json) 逐步收斂，新增原生交易接線及移除後未清理基線均由架構檢查拒絕。基線不授予新增例外。
