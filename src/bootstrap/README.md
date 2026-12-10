# Bootstrap

依實際用例接線。Bootstrap 是服務端唯一 Composition Root，負責具名操作、依賴注入、事件訂閱及跨域交易組裝，不成為新的業務事實所有者。[架構規範](../../docs/development/architecture.md)（正在前往 [V2 目標架構](../../docs/development/architecture-change-v2.md)）。本文補充本層開發規範，不自行擴大現行匯入權限。

## 目錄結構

```text
bootstrap/
├── index.server.ts
├── operations/
│   ├── access/
│   ├── account/
│   ├── activity/
│   ├── automation/
│   ├── contract/
│   ├── explore/
│   ├── iam/
│   ├── interaction/
│   ├── issue/
│   ├── line-identity/
│   ├── line-messaging/
│   ├── notification/
│   ├── project/
│   ├── repository-events/
│   ├── repository/
│   └── rich-menu/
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

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| index.server.ts | 跨入口共用 Principal 驗證入口及必要型別 | 巨型全庫 barrel、具體授權政策 |
| operations/ | 具名操作、來源用例與 Port 接線 | 業務不變量、傳輸格式的新所有權 |
| dependencies/ | 依賴提供者、跨域交易與資料所有者 Adapter 協作 | 單域持久化實作、直接讀寫其他 Context 集合 |
| events/ | 來源事件、已組裝 Handler 與 Event Bus 的訂閱接線 | 定義業務事件、決定業務效果或實作投遞機制 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph ENTRY["routes/ · 正式入口"]
    RPC["Server Functions"]
    HTTP["Server Routes / Webhook / Worker / 排程入口"]
  end
  subgraph BOOT["bootstrap/ · 組裝根"]
    ROOT["index.server.ts"]
    OPS["operations/"]
    DEPS["dependencies/"]
    EVENTS["events/"]
    PRINCIPAL["operations/account/principal.server.ts"]
  end
  subgraph CT["contexts/"]
    subgraph A["Context A"]
      AU["contracts/application.ts"]
      AP["contracts/persistence.ts / 具名 Port"]
      AX["contracts/index.ts / events"]
    end
    subgraph B["Context B"]
      BU["contracts/application.ts"]
      BP["contracts/persistence.ts / 具名 Port"]
    end
  end
  subgraph INFRA["infrastructure/"]
    DATA["各資料所有者 Adapter"]
    LINE["LINE / Firebase 技術 Adapter"]
    BUS["messaging/event-bus/"]
  end
  subgraph FOUNDATION["基礎協定與設定"]
    CORE["core/"]
    ENV["environments/"]
  end
  RPC --> ROOT
  HTTP --> ROOT
  RPC --> OPS
  HTTP --> OPS
  ROOT --> PRINCIPAL
  ROOT --> CORE
  OPS --> DEPS
  OPS --> AU
  OPS --> EVENTS
  OPS --> LINE
  DEPS --> AP
  DEPS --> BP
  DEPS --> BU
  DEPS --> DATA
  DEPS --> CORE
  EVENTS --> AX
  EVENTS --> BU
  EVENTS --> BUS
  LINE --> ENV
```

箭頭為主要合法靜態依賴示例，不是 Runtime 呼叫順序或完整 AST 實測圖；subgraph 不授權組內任意匯入。Context A/B 是角色示例，實際關係以[具名跨域契約](../contexts/README.md#具名跨域契約)為準。events 可依現行具名接線使用已組裝 Handler，不得與 operations 形成循環。圖中未畫出的合法細部依賴依下表及現行架構規範判定。

## 依賴白名單

| 匯入來源 | 允許的依賴 | 限制 |
| --- | --- | --- |
| index.server.ts | 既有 Principal 入口、Core 必要型別 | 不擴張為全庫操作匯出 |
| operations/ | Bootstrap 具名依賴、事件接線、Context 公開用例及必要契約、Infrastructure、Core、Environments | 依實際操作消費；不得直接取代來源業務政策 |
| dependencies/ | 具名 Bootstrap 接線、Context 公開 Port 與必要用例、Infrastructure、Core、Environments | 跨域交易委派資料所有者；不得直接存取他域集合 |
| events/ | 來源公開事件、已組裝 Handler、具名 Event Bus 及必要公開契約 | 註冊與接線，不自行決定業務效果 |

MUST 核對解析後的 import、import type、re-export、可解析的 dynamic import 及循環。不得反向匯入 App、Routes、shadcn 或 Context 私有實作；不得經間接匯入規避公開入口。具名框架或 SDK 技術能力由 Infrastructure 接入，現有接線差異按 V2 遷移規範處理，不因文件更新自動擴權。

## 內部構件分類

| 構件 | 安置 |
| --- | --- |
| Operation composition | operations/ 所屬用例，組裝 Actor、用例及 Port |
| Dependency provider | dependencies/ 所屬 Context 或跨域能力 |
| Transaction composition | dependencies/；建立或傳遞共同交易範圍 |
| Event subscription | events/；來源事件與消費 Handler 接線 |
| Principal boundary | 既有 index.server.ts 與 account/principal.server.ts |
| 技術 Adapter | Infrastructure |
| 業務 Command、Query、Event Handler | 來源 Context Application |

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

| 入口 | 指定消費者與用途 |
| --- | --- |
| [index.server.ts](index.server.ts) | 正式服務端入口；withPrincipal、Principal 型別 |
| operations/ 具名 .server.ts | 對應 HTTP/RPC、Webhook、Worker、排程及其他已登記服務端入口 |
| dependencies/ 具名 provider | Bootstrap 內部組裝及現有指定消費者 |
| [events/repository-event-bus.server.ts](events/repository-event-bus.server.ts) | repositoryEventBus；Repository 事件接線 |

新增公開操作先核對[操作清冊](../../docs/development/operations.md)與[操作契約](../core/operation/README.md)。保留已發布 Operation ID、RPC ID、HTTP 路徑、身分及結果格式。禁止為方便匯入而擴大根 barrel。

## 命名規範

目錄與檔案採 kebab-case；組裝檔案依既有 .server.ts 命名，函式採 camelCase，型別採 PascalCase。沿用來源 Context 的業務詞根、具名操作及依賴角色，不使用無法辨識用途的 generic service、manager 或 helper 作為新入口。技術平台名稱只用於實際平台接線。

## 依賴生命週期與一致性管理

| 責任 | 處理原則 |
| --- | --- |
| Principal | 正式入口使用既有驗證機制；系統工作使用具名可信執行上下文 |
| 用例依賴 | 依實際消費者注入公開 Port，避免隱藏全域依賴 |
| 交易 | 必須強一致時共用交易範圍，各資料所有者 Adapter 分別讀寫 |
| 事件 | 註冊來源事件與消費者；可靠投遞由既有 Bus 及投遞紀錄管理 |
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

LINE SDK 與平台協定歸 Infrastructure；帳戶映射、群組治理、派送資格依 Account、Interaction、Notification 等來源政策，IAM 依可信 Principal 授權。保留現有 Token Exchange 與 Firebase Session 分離、Webhook Route → Bootstrap → LINE 驗簽 Adapter 接線；驗簽成功後才分派或持久收件。即時 Reply、Push、Service Message 分別遵循既有協定與重試政策，不將所有外部操作套用同一重試策略。排程與 Worker 不得繞過來源用例的業務資格及資料所有權。具體遷移依 [V2](../../docs/development/architecture-change-v2.md) 與 [LINE Integration](../infrastructure/integrations/line/AGENTS.md)。

## 錯誤處理

來源用例決定業務拒絕；Adapter 處理技術錯誤；Routes 映射傳輸結果。Bootstrap 保留錯誤語意、交易回滾及既有接線的診斷資訊，不吞沒業務拒絕或將未確認結果宣告成功。記錄技術失敗時避免輸出憑證及敏感內容；重試依具名操作和可靠投遞契約，不自行建立全域錯誤階層。

## 開發範例

| 需求 | 安置 |
| --- | --- |
| HTTP/RPC 共用 Principal | index.server.ts |
| Repository 建立或移轉接線 | operations/repository/ |
| Account 與 IAM 跨域交易依賴 | dependencies/account/、dependencies/iam/，依具名所有者 |
| IssueClosed 訂閱接線 | events/repository-event-bus.server.ts |
| LINE Token Exchange | operations/line-identity/；技術驗證由 LINE Integration |
| LINE Webhook 接線 | operations/line-messaging/ |
| 業務不變量或 Firestore 單域讀寫 | 來源 Context 或資料所有者 Adapter，不放 Bootstrap |

範例為現有目錄與責任定位，不宣告所有 V2 遷移已完成。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| pnpm check:architecture | 公開入口、依賴方向、集合所有權、Server 邊界及無循環 |
| pnpm typecheck | 注入 Port、操作與實際消費者型別一致 |
| pnpm check:contracts | 操作 ID、傳輸、具名接線符合清冊 |
| 正式入口測試 | 相同操作的成功、拒絕、錯誤及授權一致 |
| Firestore Emulator 整合測試 | 跨域提交、版本衝突及回滾 |
| 事件與 LINE 測試 | 重送、消費者失敗、恢復、驗簽及投遞結果 |
| pnpm build、pnpm check:bundle | 特權組裝不進入 Browser Bundle |

AST 不足以證明 Bootstrap 沒有業務政策，須配合來源審查與行為測試；V2 新增規則應核對現有檢查器覆蓋。

## 驗收

執行 `pnpm check:architecture` 並從受影響的入口驗證成功、拒絕與錯誤傳遞。跨域寫入驗證提交與回滾。事件驗證包含重送、消費者失敗以及復原。


依 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口) 選型別與契約檢查（check:architecture 已含 check:contracts）；跨域交易及事件測試依 dependencies/、events/ 的 AGENTS.md 選擇實際案例。必要時執行 pnpm verify:full。文件更新不代表已通過實作驗收。
