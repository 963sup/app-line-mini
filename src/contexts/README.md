# 限界上下文目錄

Contexts 持有業務事實、用例與不變量。DDD 戰略設計依 [Domain Map](domain-map.md)，本文負責六邊形構件安置、公開契約、依賴及具名協作。各 Context 的章程與通用語言記錄業務邊界及交付狀態。從下方索引進入來源章程、詞彙、模型及操作。

## 目錄樹

```text
contexts/
├── account/
├── analytics/
├── automation/
├── content/
├── contract/
├── conversation/
├── explore/
├── finance/
├── iam/
├── interaction/
├── knowledge/
├── notification/
├── points/
├── project/
├── repository/
└── schedule/
```

## 領域文件閱讀索引

由 [Domain Map](domain-map.md#bounded-contexts界限上下文)定位 16 個現行 Context。各域依來源章程及現行公開契約承擔責任。Analytics 與 Explore 以查詢提供能力，兩域沒有持久根集合。

| Context／交付          | 作用域                   | 章程                            | 統一語言                         | 領域模型                      | 操作與驗收                    | 根集合                                          |
| ---------------------- | ------------------------ | ------------------------------- | -------------------------------- | ----------------------------- | ----------------------------- | ----------------------------------------------- |
| Account／現行          | `account/AGENTS.md`      | [章程](account/CONTEXT.md)      | [詞彙](account/language.md)      | [模型](account/model.md)      | [Port](account/ports.md)      | [清冊](account/firestore-collections.json)      |
| IAM／現行              | `iam/AGENTS.md`          | [章程](iam/CONTEXT.md)          | [詞彙](iam/language.md)          | [模型](iam/model.md)          | [Port](iam/ports.md)          | [清冊](iam/firestore-collections.json)          |
| Interaction／現行      | `interaction/AGENTS.md`  | [章程](interaction/CONTEXT.md)  | [詞彙](interaction/language.md)  | [模型](interaction/model.md)  | [Port](interaction/ports.md)  | [清冊](interaction/firestore-collections.json)  |
| Repository／現行       | `repository/AGENTS.md`   | [章程](repository/CONTEXT.md)   | [詞彙](repository/language.md)   | [模型](repository/model.md)   | [Port](repository/ports.md)   | [清冊](repository/firestore-collections.json)   |
| Project／現行          | `project/AGENTS.md`      | [章程](project/CONTEXT.md)      | [詞彙](project/language.md)      | [模型](project/model.md)      | [Port](project/ports.md)      | [清冊](project/firestore-collections.json)      |
| Contract／現行         | `contract/AGENTS.md`     | [章程](contract/CONTEXT.md)     | [詞彙](contract/language.md)     | [模型](contract/model.md)     | [Port](contract/ports.md)     | [清冊](contract/firestore-collections.json)     |
| Notification／現行     | `notification/AGENTS.md` | [章程](notification/CONTEXT.md) | [詞彙](notification/language.md) | [模型](notification/model.md) | [Port](notification/ports.md) | [清冊](notification/firestore-collections.json) |
| Explore／現行          | `explore/AGENTS.md`      | [章程](explore/CONTEXT.md)      | [詞彙](explore/language.md)      | [模型](explore/model.md)      | [Port](explore/ports.md)      | [清冊](explore/firestore-collections.json)      |
| Conversation／首批生效 | `conversation/AGENTS.md` | [章程](conversation/CONTEXT.md) | [詞彙](conversation/language.md) | [模型](conversation/model.md) | [Port](conversation/ports.md) | [清冊](conversation/firestore-collections.json) |
| Automation／首批生效   | `automation/AGENTS.md`   | [章程](automation/CONTEXT.md)   | [詞彙](automation/language.md)   | [模型](automation/model.md)   | [Port](automation/ports.md)   | [清冊](automation/firestore-collections.json)   |
| Content／首批生效      | `content/AGENTS.md`      | [章程](content/CONTEXT.md)      | [詞彙](content/language.md)      | [模型](content/model.md)      | [Port](content/ports.md)      | [清冊](content/firestore-collections.json)      |
| Analytics／首批生效    | `analytics/AGENTS.md`    | [章程](analytics/CONTEXT.md)    | [詞彙](analytics/language.md)    | [模型](analytics/model.md)    | [Port](analytics/ports.md)    | [清冊](analytics/firestore-collections.json)    |
| Schedule／首批生效     | `schedule/AGENTS.md`     | [章程](schedule/CONTEXT.md)     | [詞彙](schedule/language.md)     | [模型](schedule/model.md)     | [Port](schedule/ports.md)     | [清冊](schedule/firestore-collections.json)     |
| Finance／首批生效      | `finance/AGENTS.md`      | [章程](finance/CONTEXT.md)      | [詞彙](finance/language.md)      | [模型](finance/model.md)      | [Port](finance/ports.md)      | [清冊](finance/firestore-collections.json)      |
| Knowledge／首批生效    | `knowledge/AGENTS.md`    | [章程](knowledge/CONTEXT.md)    | [詞彙](knowledge/language.md)    | [模型](knowledge/model.md)    | [Port](knowledge/ports.md)    | [清冊](knowledge/firestore-collections.json)    |
| Points／首批實施       | `points/AGENTS.md`       | [章程](points/CONTEXT.md)       | [詞彙](points/language.md)       | [模型](points/model.md)       | [Port](points/ports.md)       | [清冊](points/firestore-collections.json)       |

戰略與實施順序由 Domain Map 維護。章程負責情境、邊界、交付與啟動判準，詞彙負責名稱及翻譯，模型負責不變量、狀態及保存，Port 負責操作追蹤、契約、接線及驗收。現行已發布行為以來源程式契約及測試為準，集合以該 Context 的 firestore-collections.json 為準。權責變更須依 [遷移驗收](../../docs/development/architecture.md#變更與驗收)。

產品演進的現行口徑見[架構基準](../../docs/development/architecture.md#現行架構基準)。先前基準及複核見[歷次取證紀錄](#歷次取證紀錄)。

## 從需求找到修改點

1. 知道資源或業務事實時，從 [Domain Module Map](domain-map.md#domain-module-map) 找所有者，再從該域 model.md 進入具名模型。
2. 知道畫面、HTTP 或 RPC 時，從該域 ports.md 或[操作清冊](../../docs/development/operations.md#傳輸入口與意圖的雙向對照)回查輸入契約、Bootstrap、來源用例及對應測試。
3. 改動跨及來源授權、固定證據、可靠事件或原子提交時，按本頁[具名跨域契約](#具名跨域契約)追到提供方。直接匯入以 [Context Mapping](context-mapping.json) 為準。

首批之後仍待決定的權責見[演進順序](domain-map.md#建議實施順序與未決事項)。已接線域中，Contract 的履約驗收與終止、Project 的逐專案角色與欄位、Explore 的索引與排行、Repository 的手動 Workflow 也各有獨立的生效條件。對應規格見各列章程及模型。

## 七項業務操作語意

以實際行為而非框架、畫面或資料表推導用例。七項是共同分析語言與驗收維度，不是固定的執行順序、資料結構或必須各自建立的程式模組。

| 語意                  | 本質問題                                            | 設計與所有權                                                                                                                                              |
| --------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor（行為主體）     | 誰正在操作、代表誰？                                | 服務端從可信憑證建立 Principal；具名系統工作依其可信執行上下文，匿名依明確公開政策。不得用呼叫者提供的身分、所選帳戶或資源 Owner 替代實際操作者。         |
| Resource（資源）      | 操作什麼資源、實際歸屬何處？                        | 來源 Context 以穩定識別及關係解析真實資源與 Scope；建立時解析目標容器及預定資源，不假設尚未存在的資源已有 ID。                                            |
| Action（操作）        | 使用者或系統要完成什麼行為？                        | 來源 Application 的具名 Command／Query；HTTP method、RPC、UI、Webhook 只是入口，不能替代業務意圖。                                                        |
| Authorization（授權） | 此 Actor 對此 Resource 是否具有執行 Action 的資格？ | IAM 與來源用例依有效身分、成員、角色、權限、可見性及存取政策判定；預設拒絕，具名匿名政策除外。                                                            |
| Policy（業務規則）    | 即使具備資格，這項行為是否符合業務規則？            | 來源 Domain／Application 維護前置條件、合法關係、不變量與治理限制。IAM 自有 Policy 仍指其存取與治理政策；不得因本模型搬移或重新定義既有領域詞彙。         |
| State（狀態）         | 目前事實為何、允許讀到什麼、成功後如何改變？        | Query 依可見範圍回傳結果而不改變業務事實；Command 依來源規則計算或執行合法轉移，必要時於原子一致性邊界核對前置狀態與版本。拒絕不得造成被拒絕的業務效果。  |
| Event（事件）         | 實際發生了什麼事實？                                | 來源 Context 定義有意義的領域事實與必要事件；需要可靠交付時，業務狀態與待送事件原子保存，提交後再對外投遞。不得將請求意圖、失敗或未確認結果當作成功事實。 |

概念上，命令只有在適用的授權與業務規則均成立、必要狀態條件有效時才可提交；授權和 Policy 可共享必要事實，但不可互相替代。查詢不必產生領域事件，未改變狀態也不必製造成功事件；具業務意義的讀取事實或拒絕紀錄依來源既有規格獨立處理。此模型不要求所有操作都有相同七個參數、七個物件或七個檔案，不新增通用 Operation Engine、Policy Engine 或強制 Event Sourcing。

### 開發與驗收範例：關閉 Issue

- Actor：已驗證的操作者。
- Resource：來源 Repository 的 Issue，以穩定 ID 及真實歸屬定位。
- Action：close Issue，而非任意更新文件。
- Authorization：按來源 Repository／IAM 規則檢查該操作者的關閉資格。
- Policy：依來源 Issue 規則核對可關閉狀態與合法 CloseReason。
- State：依現行版本條件將開啟狀態轉為關閉，更新必要版本；過期版本或不合法轉移不得覆寫。
- Event：若來源規格要求 issue.closed，成功提交才形成可投遞事實；重送依既有事件與操作契約處理。

原始碼入口：[具名用例](repository/application/commands/issue/manage-issue.ts)、[狀態規則](repository/domain/issue/issue.ts)、[Issue 領域指引](repository/domain/issue/README.md)。驗收依實際用例選擇合法操作、未授權、已授權但規則不符、適用的版本衝突／重送／並行，核對回應、權威狀態與必要事件。七項語意可直接記錄於既有章程、契約及測試，不新增逐操作表單或機械化文件產生器。

## 目錄結構

目錄順序為 **Bounded Context → Hexagonal Architecture Layer → Domain Module → DDD Building Blocks**。Domain 模組按通用語言與業務責任命名。單一模型可直接置於模組內，資料表與技術框架不決定聚合邊界。

```plaintext
src/contexts/<context>/
├── domain/
│   └── <domain-module>/       # 具共同語言、生命週期或不變量的業務模組
│       ├── <model>.ts
│       └── events/            # 有多個相關構件時才按 DDD Building Block 細分
├── application/
│   ├── commands/<業務模組>/
│   ├── queries/<業務模組>/
│   ├── event-handlers/<業務模組>/
│   └── ports/{in,out}/<業務模組>/
├── contracts/
│   ├── index.ts               # 跨 Context 的公開契約
│   ├── client.ts              # 瀏覽器可使用的模型
│   ├── application.ts         # Bootstrap 可組裝的用例
│   ├── persistence.ts         # 出站實作所需 Port 和模型
│   └── operations/            # Valibot 傳輸契約
├── tests/
│   ├── domain/
│   ├── application/<業務模組>/
│   └── integration/<業務模組>/
├── AGENTS.md
├── CONTEXT.md
├── language.md
├── model.md                  # 一致性邊界與狀態規則
├── ports.md                  # 能力、操作、接線與驗收證據
└── firestore-collections.json # 宣告來源 Adapter 使用的 Admin Firestore 根集合
```

以上為按需建立的構件模板，不要求每個 Context 具備全部子目錄或公開入口。尚未交付的能力維持現有章程與指引，不提前實作。

## 職責矩陣

全域子域分類、Context 清冊、事實所有權與排除邊界統一見 [Domain Map](domain-map.md#bounded-contexts界限上下文)。詳細業務語意、交付與用例依各 Context 章程及詞彙，實際協作依本文[具名跨域契約](#具名跨域契約)。

## 靜態依賴

依 [現行靜態依賴矩陣](../../docs/development/architecture.md#靜態依賴)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/ast.md) 核對。從下方公開入口識別各類消費者。核對某筆跨域靜態匯入時，以 [直接匯入登記](context-mapping.json) 定位消費檔案與來源契約。要求執行期注入或訂閱時，循 [具名跨域契約](#具名跨域契約) 找 Bootstrap 接線。 Context 內部構件的安置另見 [Context 結構指南](../../docs/development/context-structure.md)。

## 內部構件分類

| 構件                              | 安置與責任                                                  |
| --------------------------------- | ----------------------------------------------------------- |
| Aggregate / Entity / Value Object | domain/ 業務模組；依生命週期、識別及不變量分類              |
| Domain Policy / Service           | domain/；表達業務規則，不執行 I/O                           |
| Domain Event                      | domain/ 所屬模組的 events/；來源內部語意                    |
| Command / Query / Event Handler   | application/；具名用例、查詢、事件消費                      |
| Inbound / Outbound Port           | application/ports/{in,out}/；由需要能力的 Context 定義      |
| Integration Event                 | contracts/events/，經 contracts/index.ts 或既有具名契約公開 |
| Transport Contract                | contracts/operations/；Valibot schema、穩定 Operation ID    |
| Tests / Charter / Language        | tests/、CONTEXT.md、language.md；驗證與定義業務邊界         |

- **MUST** 用 Context 的通用語言命名領域檔案。內部事件放在 `domain/<domain-module>/events/`。向其他 Context 公開時，於 `contracts/events/` 定義整合事件並由 `contracts/index.ts` 匯出。
- **MAY** 依協定和實作需要選用圖中的子目錄。加入第一個實作時建立目錄。

不依資料表或技術 SDK 劃分 Aggregate，不因形式完整建立空目錄、通用 Aggregate Base Class 或全域 Bus。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增或修改構件"] --> A{"屬於具體業務事實或用例？"}
  A -->|否| X["依責任選 Core / App / Routes / Infrastructure / Environments"]
  A -->|是| B["依章程與通用語言選來源 Context"]
  B --> C{"規則、模型或合法狀態轉移？"}
  C -->|是| D["domain/"]
  C -->|否| E{"具名操作、查詢或事件消費？"}
  E -->|是| F["application/"]
  E -->|否| G{"需外部能力或 I/O 介面？"}
  G -->|是| H["application/ports/；實作留外部"]
  G -->|否| I{"其他消費者需要公開契約？"}
  I -->|是| J["contracts/ 依消費者選入口"]
  I -->|否| K["留在原業務模組或重新判定責任"]
```

跨域時先定位事實所有者、消費者、契約方向、授權、一致性、錯誤與測試，再依[具名跨域契約](#具名跨域契約)確認。不可因操作同時涉及兩域便將業務規則移入 Bootstrap 或 Core。新增 Context 須有可辨識的業務語言與責任邊界；不因新增工具、頁面或技術平台而建立。

## 公開入口

| 公開面                   | 指定消費者                                       |
| ------------------------ | ------------------------------------------------ |
| contracts/index.ts       | 其他 Context，依具名跨域關係                     |
| contracts/client.ts      | App / Browser 及必要傳輸映射                     |
| contracts/application.ts | Bootstrap 的具名用例組裝                         |
| contracts/persistence.ts | Infrastructure 及 Bootstrap 所需 Port 與資料協定 |
| contracts/operations/    | HTTP / RPC 入站 Adapter                          |
| 其他具名契約             | 現行規範指定的消費者                             |

不要求每個 Context 提供所有入口；不得暴露整個私有目錄。來源契約的公開模型不得反向匯入消費者。Operation 實作遵循[操作契約指南](../core/operation/README.md)。

## 命名規範

以各 Context 的 language.md 為準。目錄與檔案採 kebab-case，型別採 PascalCase，函式採 camelCase；Command、Query 與具名組裝使用具體業務動詞及資源詞根，避免模糊的 execute、parse、perform 公開值匯出。維持已發布 Operation ID、資源識別、事件及 wire format 的相容性。更多見[目錄分類規範](../../docs/development/context-structure.md)。

## 業務狀態與一致性管理

| 模式           | 靜態依賴                                                 | Runtime                                  |
| -------------- | -------------------------------------------------------- | ---------------------------------------- |
| 純契約         | A → B 公開契約                                           | 使用來源語意、型別或純政策               |
| 同步查詢／命令 | A → 自身 Port；Bootstrap → B 公開用例及 A 公開 Port      | 注入 B 的具名能力；B 維持來源政策        |
| 整合事件       | B Handler → A 公開事件；Bootstrap → 事件、Handler 與 Bus | A 提交來源狀態及可靠投遞紀錄，Bus 投遞 B |
| 同交易協作     | Bootstrap → 雙方公開 Port、用例與 Adapter                | 必要時共用交易範圍，各自資料所有者讀寫   |

```mermaid
sequenceDiagram
  participant O as Bootstrap
  participant A as Context A
  participant P as A 注入 Port
  participant B as Context B 公開能力
  O->>A: 組裝依賴並執行用例
  A->>P: 請求來源事實或能力
  P->>B: 依具名契約呼叫
  B->>B: 來源授權與不變量
  B-->>P: 來源結果
  P-->>A: 映射結果
  A->>A: 自身業務政策
  A-->>O: 結果
```

資料根集合所有權依各 Context 的 firestore-collections.json；無集合或未交付者依章程明確記錄。禁止直接操作其他 Context 的私有集合。強一致需求才共用交易；外部不可回滾副作用不在可重試交易 callback 執行。可靠事件依來源提交、目的端去重及重送測試驗收。同步、事件與交易是不同協作模式，不因 Runtime 雙向流動就允許靜態循環。

## 具名跨域契約

### 現行首批協作

- Finance 預算與財務意圖透過同一交易的 Account 歸附、IAM Owner 評估、Repository 歸屬與完整讀權及 Content 固定版次；Points 接受具名財務交易來源，直接發放查根預算生效狀態；不取得 Points 私有資料。正式啟用依章程及發布驗收。[Finance Port](finance/ports.md) · [Points Port](points/ports.md)

- Conversation 經 Interaction 查核當前綁定及在席，自己判定收集範圍及來源版本。群聊政策、審核與摘要沿用原交易。[接線](../bootstrap/operations/line-messaging/line-conversation.server.ts) · [Port](conversation/ports.md)
- Schedule、Content、Finance、Knowledge 各有具名交易 Store，使用同一 Repository 快照的完整讀權、Owner 資格與歸屬世代。Finance 與 Knowledge 經 Content 具名入口取得同庫固定 File Revision；Repository 提供來源歸屬與當前讀權。[Schedule](schedule/ports.md) · [Content](content/ports.md) · [Finance](finance/ports.md) · [Knowledge](knowledge/ports.md)
- Automation 同一提交保存 Run 和由 Repository 來源命令建立的目的 Issue。Project 草稿轉正使用同一來源建立契約。Analytics 在讀取端使用兩份已授權的來源結果。[Automation](automation/ports.md) · [Analytics](analytics/ports.md)

### Interaction × Account

群組管理查詢使用 Account 公開的組織、Owner 與 Team 識別規則。[Repository 通知設定](interaction/application/commands/binding/manage-line-group.ts)、[簽到授權](interaction/application/queries/binding/authorize-bound-check-in.ts)及[綁定作用域](interaction/application/queries/binding/resolve-line-resource.ts)都消費 Account 的組織識別規則。Bootstrap 在同一交易內提供帳戶歸屬與 IAM 管理權，Interaction 據此決定可綁定資源及能力。任一來源讀取失敗會中止該次查詢。[管理範圍查詢](interaction/application/queries/binding/resolve-line-resource.ts) · [具名消費者](context-mapping.json)

### Account × IAM

- **MUST** 建立 Enterprise 或 Organization 時，將操作者加入成員及直接 Owner 指派。以同一帳戶版本提交。移除成員時撤銷直接 Owner，再次加入時重新指派。遇到版本衝突時重新讀取並確認。[組裝點](../bootstrap/operations/account/ownership.server.ts) · [並行驗收](../../tests/integration/ownership.test.ts)
- **MUST** 有效 Owner 須同時具有該帳戶的有效成員資格與直接 Owner 指派。Enterprise 與 Organization 在所有權移轉、成員退出及角色撤銷後須各有至少一位有效 Owner。三種異動共用帳戶版本檢查。[並行撤銷驗收](../../tests/integration/ownership.test.ts)
- **MUST** 成員資格或角色撤銷後，基於該關係的權限隨之失效；若另有有效授權，IAM 依剩餘依據評估。
- **MUST** Account 保存版本化成員名冊、Team 與直接 Owner 指派；IAM 以它們及來源資源的角色指派決定資格，透過來源提供的 Port 提交資格異動。

### Account × Repository／Project 的寫入交易

- **MUST** Repository 與 Project 在自己的寫入交易內，透過 [Account 公開契約](../bootstrap/operations/account/collaboration.server.ts)核對個人所有者仍存在，或組織所有者的版本仍相符。操作者授權依 IAM 決策，來源 Context 維護資源的不變量。

### Account × Repository

- **MUST** Repository 建立或移轉時，依 Account 提供的帳戶類型確認 Owner 為 User 或 Organization。

Repository 的 IssueClosed 也經[訂閱組裝](../bootstrap/events/repository-event-bus.server.ts)送到 Account。Account 自行決定個人首次成就，重送只重現同一效果。[驗收](../../tests/integration/issue-achievement.test.ts)

### Account × Project

- **MUST** Project 建立時依 Account 提供的帳戶類型確認 Owner 為 User 或 Organization。現行容器命令涵蓋改名、關閉、重開與刪除；移轉需另定用例。

### IAM × Repository

- **MUST** IAM 依 Repository 提供的目標資源、歸屬與可見性評估角色指派及 Outside Collaborator 的特定資源授權。

### IAM × Project

- **MUST** 分別評估 Project 與被引用資源的讀取權；專案可引用多個 Repository，專案存取權不得擴大來源資源權限。

### IAM × Notification

- **MUST** 從撤權生效起，開啟舊通知也須套用當下的授權。
- **MUST NOT** 透過通知、訂閱或關注取得來源資源的額外權限或受保護內容。

### IAM × Explore

- **MUST** 即使索引尚未更新，後續查詢也須遵守已生效的撤權。

### Repository × Project

- **MUST** Repository 與 Project 共同依[專案導覽與收錄契約](project/CONTEXT.md#專案與來源資源)處理同所有者導覽與跨庫收錄。
- **MUST** 跨域定位資源時保留來源編號的所屬範圍。
- **MUST** 草稿轉正以 Project 管理資格及 Repository 自己的 Issue 建立資格提交。來源與 Item 同交易寫入，重送依原 Item 判定。[契約與驗收](project/ports.md)
- **MUST** Repository 更名或移轉後，ProjectItem 仍須能透過穩定引用識別同一資源。

### Repository × Notification

Repository 發布 Issue、Pull Request、Discussion 的具名協作 occurrence；Notification 以消費者 Port 取得事件當時的參與候選及當前讀權，決定提及、參與、訂閱、Watch、審查等接收效果。來源寫入與待投遞同筆提交；每頁消費效果與游標同筆提交。[協作用例](notification/application/event-handlers/inbox/receive-collaboration.ts)

- **MUST** Repository 提供 IssueEdited 來源事實；Notification 透過具名來源讀取核對接收資格並依自身提及政策更新個人 Thread。來源事實不攜帶歷史正文，也不授予讀權。[提及用例](notification/application/event-handlers/inbox/receive-issue-mention.ts)

- **MUST** Repository 以 Published Language 提供 `IssueClosed` 事件。Notification 消費該事件，透過 Interaction 讀取 LINE 群組綁定並判定派送資格，並取得 Repository 提供的來源可見性。LINE Integration 負責傳輸與重試，事件組裝負責接線。[事件契約](repository/contracts/index.ts) · [群組通知用例](notification/application/event-handlers/delivery/line-group-issue-closed.ts)

### Repository × Explore

Repository 提供按 Owner 查閱的清單，以及依直接授權取得的最小搜尋摘要。Explore 合併結果時沿用來源範圍及讀權。候選持久索引依 [Explore 搜尋規則](explore/CONTEXT.md#搜尋規則)維護。

### Project × Notification

- **候選協作。** 未接入 Project 活動事件；若啟動且通知涉及被引用項目的內容，須依 IAM 決策檢查來源讀取權。

### Project × Explore

- **MUST** 搜尋涵蓋 Project 或其項目時，分別套用 Project 與來源資源的可見性。
- **MUST NOT** 因使用者能找到 Project 而顯示其無權讀取的來源摘要。

## 開發範例

| 需求                     | 安置                                            |
| ------------------------ | ----------------------------------------------- |
| Issue 合法關閉與來源事件 | Repository Domain / Application                 |
| Project 收錄來源 Issue   | Project Application；依來源契約驗證             |
| Owner 與角色資格         | Account 來源事實、IAM 政策、既有跨域交易        |
| 合約履約基準             | Contract                                        |
| LINE 群組綁定與收集政策  | Interaction；平台協定留 Infrastructure          |
| IssueClosed 通知         | Notification Event Handler；Repository 公開事件 |
| 搜尋結果授權             | Explore 與來源 Context / IAM                    |

## 驗收

依 [領域文件閱讀索引](#領域文件閱讀索引) 找來源章程和測試。先驗證受影響的規則、用例及公開契約。交易與跨域協作按 [整合測試指引](../../tests/integration/AGENTS.md) 用隔離 Emulator 驗證撤權、競爭、回滾及重送。

共同命令與選測範圍見 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口)。

## 歷次取證紀錄

早期程式基準為 `8ec49e8`。以 Repomix 1.19.0 封裝 Context、Bootstrap 事件與架構文件共 457 檔，反查八個現行 Context 的 37 個 Domain 子目錄及 54 個 TypeScript 檔。TypeScript Native LSP 7.0.2 對每個 Domain 檔案選一個匯出符號查引用；沒有外部引用的局部值另查同檔使用者。Graphify 的 `7e40e4e` 索引提供 IAM 資格異動、Interaction 候選審核的依賴線索，未收錄的 activity-access 由本機 LSP 追到 Repository 出勤入口。各域 model.md 記錄模組裁定，ports.md 指出現行案例與設計反例。

本次以現行 AST 比對到 12 個具名消費檔案、13 組直接跨域配對與 50 個登記根集合。架構、操作契約、API 清冊與 64 項純測試通過。另以獨立 Firestore Emulator 重跑 [Issue 圖](repository/tests/integration/issue/manage-issue-relations.test.ts)、[Owner](../../tests/integration/ownership.test.ts)、[邀請](../../tests/integration/access-invitations.test.ts)、[Gist 與贊助頁](../../tests/integration/account-gists-sponsors.test.ts)、[草稿轉正](project/tests/integration/project-item/convert-draft-issue.test.ts)與[合約追溯](contract/tests/integration/issue-trace/manage-issue-traces.test.ts)，共 11 項通過。候選 Port 內的反例是未來切片的驗收條件。

於 `b1b33de` 工作樹複核：相對上述基準，`src/` 的程式、具名映射及集合清冊無差異。Repomix 掃描 Domain 路徑得到 54 個生產檔與 11 個測試檔；TypeScript LSP 抽查 Project 命令到出站 Port、Repository 事件到通知接線。現行架構與 V2 仍以逐項採納為界；上列測試數沿用原基準。

### 以 0992560 為基準的領域校準

以 `0992560` 為基準，Graphify 0.9.126 本機圖譜比對前後符號與依賴；遠端 `7e40e4e` 索引只供定位。Repomix 1.19.0 封裝 Context、Bootstrap 與持久化來源共 527 檔。TypeScript Native LSP 7.0.2 對 61 個現行 Domain 檔案的代表符號及 7 個契約、用例與轉移做引用追蹤。採用規則見 [Domain Module Map](domain-map.md#domain-module-map) 及各域模型。

AST 前後比對 13 個具名消費檔案及 13 組直接跨域配對，152 個框架入口宣告及 50 個登記根集合的所有權一致。七個候選 Context 與即時查詢的 Explore 維持空集合清冊。通知旗標轉移由原 Bootstrap 接線使用新增的具名組裝匯出，其餘既有公開匯出名稱保持相容。

### 全域文件複核證據

程式基準為 `71b7d83`。以下是文件判定的取樣及可重新核對的範圍。

| 核對面向     | 取證方法與結果                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 資料所有權   | 逐域解析根集合清冊，再與 `node tests/architecture/architecture.ts --view` 的 collections 及 persistence.resourcePath 比對。50 個登記名稱均出現在持久化路徑。另辨識的 lineJobs、lineDeliveries、lineNotificationSessions 屬 [LINE 整合](../infrastructure/integrations/line/README.md)，其用途與接線狀態由該層說明。                                                                                                                                   |
| 直接跨域依賴 | 從相同 AST 取來源、目的均在不同 Context 的依賴；按「消費檔案、提供 Context」去重，與 [context-mapping.json](context-mapping.json) 雙向比對。12 個檔案、13 組配對相符。透過 Bootstrap 注入的協作另見[具名跨域契約](#具名跨域契約)。                                                                                                                                                                                                                    |
| 現行接線     | Repomix 1.19.0 封裝模型、Application、契約、文件、交易組裝與整合測試共 453 檔。Graphify 的 7e40e4e 索引指出 Gist 與 Team membership 的呼叫者和出站 Port；索引缺少的交談入口改查本機。TypeScript Native LSP 7.0.2 從八個 Bootstrap 呼叫點查定義與引用，分別解析到 manageGists、changeTeamMembership、prepareConversationOperation、reviseWiki、convertDraftIssue、writeContract、setNoticeState、searchResources。各域 Port 表連至相應用例及驗收案例。 |
| 反向覆蓋     | 列舉現行各域 domain/ 與 application/（排除 ports/）的 TypeScript 檔案，反查同域文件中可解析的直接連結。54 個 Domain 檔案、70 個 Application 檔案均有去向。Operation 的多入口及複合動作依[傳輸與意圖對照](../../docs/development/operations.md#傳輸入口與意圖的雙向對照)。                                                                                                                                                                             |
| 基礎模型     | [Core](../core/README.md)提供 Principal、Resource Scope 與 TransactionScope。Account 將已驗證外部身分解析為平台使用者並持有名冊，IAM 決定動作資格，Interaction 以此約束渠道與政策。來源 Context 定義成功事實及不可分割的異動；Bootstrap 組裝交易，持久化及訊息 Adapter 執行 I/O。                                                                                                                                                                     |
| 適用驗收     | `pnpm check:architecture`、`pnpm check:api-docs` 及 `pnpm test`。前兩者核對架構、公開契約與 API 清冊；純測試 58 項通過。本次文件另外逐項核對相對連結、章節錨點、六類文件與索引。另以隔離的 Auth／Firestore／Storage Emulator 重跑八個現行域的 13 項定向案例，全部通過。涵蓋最後一個 Gist 名額、團隊並行授權、撤權後的搜尋與通知、草稿轉正、合約修訂及追溯、Wiki 改名與摘要訂閱。其餘表列案例為可重跑證據。                                            |
