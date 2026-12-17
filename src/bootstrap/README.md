# Bootstrap

## 路徑責任總覽

由具名入口注入可信主體、來源用例、Port 與 Adapter。同一次交易嘗試沿用同一個 Scope。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Bootstrap 組裝根"]
    Root --> N1["operations · 具名用例與可信 Principal"]
    Root --> N2["dependencies · Adapter 與 Port 組裝"]
    Root --> N3["events · 具名訂閱接線"]
    Root --> N4["index.server.ts · 伺服器公開入口"]
```

子路徑：[dependencies](dependencies/README.md#diagram-overview) · [events](events/README.md#diagram-overview) · [operations](operations/README.md#diagram-overview)。

依實際用例接線。Bootstrap 是服務端唯一 Composition Root，負責具名操作、依賴注入、事件訂閱及跨域交易組裝，不成為新的業務事實所有者。[現行架構](../../docs/development/architecture.md) · `AGENTS.md`

[index.server.ts](index.server.ts) 匯出 `withPrincipal` 與 `Principal`。具名用例見[操作組裝](operations/README.md)，交易與 Port 接線見[依賴提供者](dependencies/README.md)。[事件匯流排](events/repository-event-bus.server.ts)負責 Repository 事件接線。

操作依 Context、業務模組或具名跨域用例分組，LINE 等平台操作分組不代表新增 Context。按實際消費需求建立接線，不預建通用 DI Container、Service Locator 或新的組裝根。

## 職責矩陣

| 構件            | 所有權                                           | 不負責                                    |
| --------------- | ------------------------------------------------ | ----------------------------------------- |
| index.server.ts | 跨入口共用 Principal 驗證入口及必要型別          | 巨型全庫 barrel、具體授權政策             |
| operations/     | 具名操作、來源用例與 Port 接線                   | 業務不變量、傳輸格式的新所有權            |
| dependencies/   | 依賴提供者、跨域交易與資料所有者 Adapter 協作    | 單域持久化實作、直接讀寫其他 Context 集合 |
| events/         | 來源事件、已組裝 Handler 與 Event Bus 的訂閱接線 | 定義業務事件、決定業務效果或實作投遞機制  |

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/verification/ast.md) 核對。從傳輸入口所呼叫的具名操作往下追查來源用例、Port、交易與 Adapter。提交後的事件接線從 `events/` 開始。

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

先依[全庫決策樹](../README.md#程式安置決策樹)判定主要責任。具體業務規則與不變量歸來源 Context，平台 SDK、持久化與投遞實作歸 Infrastructure，HTTP／RPC 傳輸映射歸 Routes。

要組裝什麼？ （事件訂閱註冊）→ events/；要組裝什麼？ （依賴提供或跨域交易接線）→ dependencies/；要組裝什麼？ （具名用例）→ operations/；要組裝什麼？ （其他）→ 核對既有 Principal 入口或重新判定責任。

先追蹤正式入口、來源用例、實際消費者及資料所有權。只有接線責任歸 Bootstrap；跨域不變量與業務流程仍由具名來源用例持有。

## 公開入口

| 入口                                                                           | 指定消費者與用途                                    |
| ------------------------------------------------------------------------------ | --------------------------------------------------- |
| [index.server.ts](index.server.ts)                                             | 正式服務端入口；withPrincipal、Principal 型別       |
| [operations/](operations/README.md) 下的分域 index.server.ts                   | HTTP/RPC 靜態引用。Worker、延遲載入操作維持獨立入口 |
| dependencies/ 具名 provider                                                    | Bootstrap 內部組裝及現有指定消費者                  |
| [events/repository-event-bus.server.ts](events/repository-event-bus.server.ts) | repositoryEventBus；Repository 事件接線             |

新增公開操作先核對[操作清冊](../../docs/development/operations.md)與[操作契約](../core/operation/README.md)。保留已發布 Operation ID、RPC ID、HTTP 路徑、身分及結果格式。禁止為方便匯入而擴大根 barrel。

[管理接線](operations/repository/repository/manage-repository.server.ts)注入 IAM Owner 解析與來源儲存能力。[來源用例](../contexts/repository/application/commands/repository/manage-repository.ts)區分生命週期與描述欄位修改。提交前在同次交易重查來源資格與版本。Project、Content 與 Finance 判定各自讀寫資格及記錄有效性，Routes 持有 RPC 組合格式。[具名操作](operations/README.md)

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

- 正式入口 → Bootstrap Operation：已驗證身分或具名系統上下文與輸入
- Bootstrap Operation → Dependency Provider：組裝必要依賴
- Dependency Provider → Bootstrap Operation：注入 Port 與適用交易範圍
- Bootstrap Operation → Context A Application：執行具名用例
- Context A Application → Context B 公開能力：經已注入 Port 使用來源能力
- Context B 公開能力 → Context A Application：來源結果
- Context A Application → Bootstrap Operation：業務結果
- Bootstrap Operation → 正式入口：結果

Runtime 呼叫不表示 A 靜態匯入 B 的私有用例。跨域交易失敗須依契約回滾；事件重送與外部結果未確認依實際投遞協定處理。Bootstrap 不建立第二套業務授權、Session 或交易模型。

## LINE、Webhook 與背景工作接線

Repository 寫入與排程共用事件接線。[排程入口](operations/repository-events/retry-repository-events.server.ts)注入各來源作業。[入站驗證](../adapters/in/maintenance.server.ts)通過後才開啟服務。[執行器](../infrastructure/execution/poll.server.ts)管理並行、例外傳遞與有界排空。Firebase 管理操作維持環境隔離，Webhook、Worker 及排程依正式入口選用 LINE 能力。

[通道 Adapter](../adapters/README.md)負責入站協定與回應映射，Infrastructure 封裝 SDK。IAM 提供身分與綁定事實，Repository 與 Resource 各自判定來源資格。保留現有 Token Exchange 與 Firebase Session 分離、Webhook Route → Bootstrap → LINE 驗簽 Adapter 接線；驗簽成功後才分派或持久收件。即時 Reply、Push、Service Message 分別遵循既有協定與重試政策，不將所有外部操作套用同一重試策略。排程與 Worker 不得繞過來源用例的業務資格及資料所有權。具體變更依 [架構](../../docs/development/architecture.md) 與 `../infrastructure/integrations/line/AGENTS.md`。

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

## 現行責任修正

原 dependencies/*/firestore 中的來源資料 Adapter 已移入 [Infrastructure Persistence](../infrastructure/persistence/README.md)，保留既有 provider 的具名接線路徑，不改發布契約或資料模型。IAM、Repository（含 Content 與收件匣）、Project、Resource的跨所有者能力透過明確的 callback 注入，持續使用原 TransactionScope；禁止 Bootstrap 直接操作集合及文件。Repository Workflow 的讀取及重試編排由來源 Application 持有，IAM 邀請命令也由 Application 接受 Adapter 提供的交易 Port。

此修正處理持久化錯置與相關執行期接線，不宣稱所有 operations/ 的業務編排或各 Adapter 內既有政策已完成逐一抽離。剩餘責任依 [Domain Map 邊界複核](../contexts/domain-map.md#邊界複核) 的實際業務不變量及驗收逐項處理。

LINE 群組打卡的去重、結果紀錄及回覆工作由 Repository 用例決定。Content 的對話模組持有附件政策、摘要週期及確認工具動作，Project 持有直接待辦的命令判斷，Repository 持有 Issue 關閉後通知選擇。Bootstrap 注入既有來源 Port 與交易範圍，不重新定義這些決策。具名命令的動態驗收及尚未結案的責任見 [用例語意複核](../../docs/development/verification/use-case-semantics.md)。

## 共用交易執行入口

依現行交易治理規範，新交易入口組裝 [Core UnitOfWork](../core/transaction/unit-of-work.ts) 與各來源 Port。Points 由 [具名 provider](dependencies/resource/financial.server.ts) 選擇 Adapter，來源 [Application](../contexts/resource/application/commands/financial/operate-points.ts) 決定交易範圍及積分政策；[Firestore UnitOfWork](../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts) 執行原生交易。唯讀入口使用同一執行器的 `readFirestoreSnapshot`。交易重試時重新綁定所有依賴。Bootstrap 不得直接開啟 SDK 交易或自行建立 Scope。

<a id="architecture"></a>

## 架構與責任

### 責任與依賴

入口提供 withPrincipal → 具名操作；依賴提供者 （注入來源 Port）→ 具名操作；依賴提供者 （注入交易執行器）→ 具名操作。

[入口](index.server.ts) · [具名操作](operations/README.md) · [依賴提供者](dependencies/README.md)

[本層職責矩陣](README.md) · [跨層依賴](../../docs/development/architecture.md) · [設計取捨](#spec-設計決策)

<a id="spec"></a>

## 驗收規格

### 使用需求

同一項跨域操作經不同入口執行時，參與者共用可信身分與一致的提交結果。 範圍見[本層責任](#architecture)。

### 驗收案例

依[驗收指南](../../docs/development/workflow/pnpm.md)選擇適用入口。

跨域操作全部通過 → 必要寫入共同提交，訂閱者於提交後接手；其中一個來源拒絕 → 沒有局部成功寫入或成功事件。

### 延伸驗證

並行送出兩個不同主體的操作，核對各自的 Principal 與交易範圍。

<a id="spec-設計決策"></a>

### 設計決策

無狀態 Client 可以共用。Principal 與 TransactionScope 只在當次請求或回呼有效，避免不同使用者共用處理狀態。

<a id="spec-圖解"></a>

### 圖解

同一來源交易由 Bootstrap 組裝：可信請求進入具名用例，兩個來源 Port 分別核對資格及狀態，依共同一致性邊界提交。

## 施工順序

### 變更時的建議順序

列出共同成功的讀寫及來源資格檢查 → 由同一執行器建立範圍並注入各來源能力，核對提交後的事件交接；由同一執行器建立範圍並注入各來源能力，核對提交後的事件交接 → 依驗收案例對照變更前後結果；依驗收案例對照變更前後結果 （未覆蓋條件）→ 記入核對清單。

## 待核對

### 後續變更時核對

- [ ] 並行送出兩個不同主體的操作，核對各自的 Principal 與交易範圍。
- [ ] 依[驗收案例](#spec)記錄「其中一個來源拒絕」的重現步驟、實際結果與證據位置。
