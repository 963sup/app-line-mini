# 共用核心層

## 路徑責任總覽

只承載穩定且已有消費者的共同契約；不持有來源業務政策或技術 SDK。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Thin Core · 共同純契約"]
    Root --> N1["authorization · subject binding"]
    Root --> N2["identity · Principal"]
    Root --> N3["event · Fact／Subscription"]
    Root --> N4["operation · 具名契約"]
    Root --> N5["query · Cursor／Title"]
    Root --> N6["resource · Ref／Scope／Version／Coordinates"]
    Root --> N7["time · UTC／Calendar Day"]
    Root --> N8["transaction · Scope／Unit of Work"]
```

子路徑：[authorization](authorization/README.md#diagram-overview) · [event](event/README.md#diagram-overview) · [identity](identity/README.md#diagram-overview) · [operation](operation/README.md#diagram-overview) · [query](query/README.md#diagram-overview) · [resource](resource/README.md#diagram-overview) · [time](time/README.md#diagram-overview) · [transaction](transaction/README.md#diagram-overview)。

Core 提供與執行框架分離的共用型別、協定與純函式。業務語意與不變量由來源 Context 持有，技術實作由 Infrastructure 提供，Bootstrap 組裝依賴。由下方公開入口定位共用協定與其消費者。

## 開發基線

從一句可驗證的行為開始：「誰對什麼提出要求，成功或拒絕時，可以觀察到什麼？」依用例選用下列能力。

| 開發時要回答的問題       | 可沿用的 Core 能力                                                             | 由誰完成判斷或執行                                                                 |
| ------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 誰在操作？請求指向什麼？ | 已驗證的 `Principal`、共用資源欄位解析；需要既有範圍詞彙時使用 `ResourceScope` | 伺服器建立可信身分，來源 Context 解析資源，依 IAM 與來源政策判定權限               |
| 呼叫者可以依賴什麼？     | 對外操作沿用 `OperationContract` 描述輸入、輸出及認證需求                      | 來源 Context 決定 Query 可見的結果、Command 的合法狀態轉移，以及有業務意義的 Event |
| 哪些變更必須一起成功？   | 以 `UnitOfWork.run` 建立共同交易，跨 Port 傳遞 `TransactionScope`              | 用例界定提交邊界，Adapter 執行交易；從正式入口驗證拒絕、回滾及適用的重送結果       |

例如「開啟 All issues」是讀取。入口提供已驗證的查閱者，Repository 定義哪些 Issue 與他相關且可讀。開發者可以先寫出「直接受邀者可看到該筆 Issue，撤權後重新查詢就看不到」的案例，再設計查詢。這個功能可以沿用身分與操作契約，無須先實作通用 Query。

評估新抽象時，試著為各消費者寫出同一個邊界案例。以 `expectedVersion` 為例，若一個契約接受零代表初始版本，另一個從一開始計數，兩者就不能直接共用相同的輸入限制。能共同驗證的行為才是抽取候選，仍由下方安置決策樹確認所有權。這個判斷可在既有用例或測試中完成。

具名命令由來源用例持有，跨傳輸契約使用 OperationContract。

## 職責矩陣

| 目錄          | 所有權                                                 | 不負責                                            |
| ------------- | ------------------------------------------------------ | ------------------------------------------------- |
| authorization | 與已驗證 subject 比對請求綁定                          | IAM 角色、權限、具體資源授權決策                  |
| event         | 來源事件識別、發生時間與同串流版本                     | 領域事件、整合事件所有權、可靠投遞實作            |
| identity      | Principal 與共用身分語意                               | LINE/Firebase 憑證驗證、帳戶映射、Session         |
| operation     | 跨傳輸操作契約形狀                                     | 具名 Operation ID、Schema、HTTP 接線與業務用例    |
| query         | 游標輸入及續頁形狀                                     | 具體資源查詢、投影、可見性與 UI 快取              |
| resource      | ResourceRef、共用資源欄位解析與既有 ResourceScope 詞彙 | 實際資源歸屬、生命週期、授權                      |
| time          | 日期驗證、UTC 日界與比較座標                           | 日期所有權、時區政策、行程或提醒生命週期          |
| transaction   | UnitOfWork 與交易範圍的共用協定                        | Firestore Transaction、交易生命週期與跨域業務政策 |

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/verification/ast.md) 核對。從下方具名公開檔案追查相同語意的消費者。既有 Valibot 使用位於 [資源輸入解析](resource/input.ts)。

## 內部構件分類

| 構件            | 安置規則                                                      |
| --------------- | ------------------------------------------------------------- |
| Type / Value    | 已有共同語意的身分、資源範圍等型別；不複製 Domain Model       |
| Contract        | 跨傳輸、跨 Port 的穩定協定形狀；具名業務契約仍由 Context 持有 |
| Schema / Parser | 共用格式驗證及確定性轉換；不判定身分真偽、業務資格或權限      |
| Port            | 僅已證明需跨域共用的技術中立協定；預設由實際消費 Context 定義 |
| Pure Function   | 不含 I/O 或具體政策的共用運算                                 |
| Shared Kernel   | 既有共同產品語意的受控例外；不得成為無所有權的業務模型集合    |

優先使用具名檔案，不為 Type、Schema、Port 等形式建立根層 types、utils、helpers、services、bus 或 domain 目錄。result、error、pagination、idempotency、concurrency 等只是可能的能力分類，沒有實際需求前不建立；不為 CQRS 或 DDD 形式完整而實作通用 Command Bus、Query Bus 或 Aggregate 基底。

## 程式安置決策樹

先依[全庫決策樹](../README.md#程式安置決策樹)判定主要責任。具體業務事實、政策與不變量留在來源 Context 或具名跨域契約。先排除 SDK、I/O、環境設定、交易接線、訂閱註冊、路由及呈現責任。

- 已有跨域消費或明確全庫協定？ （否）→ 保留原所有者；已有跨域消費或明確全庫協定？ （是）→ 共同語意穩定、純且符合准入？；共同語意穩定、純且符合准入？ （否）→ 保留原所有者或重新界定契約。
- 共同語意穩定、純且符合准入？ （是）→ 已有適用 Core 能力？；已有適用 Core 能力？ （是）→ 使用既有能力；已有適用 Core 能力？ （否）→ 審查新增具名 Core 協定。

新增或抽取 Core 構件 MUST 有可定位的實際跨域消費者，或明確全庫協定需求；說明原所有者、共同語意、合法消費者、公開入口、依賴及測試。MUST NOT 僅因程式碼相似或預期未來重用而抽取。若來源 Context 已有可用公開契約，優先沿用；若共同產品語意確需 Shared Kernel，依下方治理規則共同審查。

## 公開入口

| 檔案                                                                   | 現有匯出                                                                                                                        | 語意                                                                                          |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [identity/principal.ts](identity/principal.ts)                         | Principal                                                                                                                       | 已驗證主體的表示；subject 為現行 Firebase UID                                                 |
| [operation/contract.ts](operation/contract.ts)                         | OperationContract、OperationDispatch、OperationOutput、operationOutputFor                                                       | 通用操作契約及已發布分派形狀                                                                  |
| [resource/input.ts](resource/input.ts)                                 | publicSearch、isResourceField、resourceFieldSchema、resourceSegmentSchema、asciiResourceIdSchema、resourceFields、expectedActor | 共用欄位、搜尋與會話一致性輸入解析                                                            |
| [resource/scope.ts](resource/scope.ts)                                 | resourceKinds、ResourceScope                                                                                                    | 既有共同資源範圍詞彙                                                                          |
| [resource/version.ts](resource/version.ts)                             | canAdvanceVersion                                                                                                               | 非負整數版本能否安全加一。初始版本、重送與授權規則由來源 Context 決定                         |
| [resource/ref.ts](resource/ref.ts)                                     | ResourceRef、sameResourceRef、resourceRefKey                                                                                    | 來源命名空間內的精確識別、比對與 tuple 鍵                                                     |
| [resource/namespace.ts](resource/namespace.ts)                         | Namespace、NameBindings、parseUsername、parseSlug、namespaceEntry、planNameChange、resolveName                                  | 公開名稱、作用域鍵、占名與單次轉址判斷                                                        |
| [resource/location.ts](resource/location.ts)                           | RepositoryItemLocation、parseResourceNumber、repositoryPath                                                                     | 資源位置與網址編號解析                                                                        |
| [authorization/expected-subject.ts](authorization/expected-subject.ts) | matchesExpectedSubject、matchesRequiredSubject                                                                                  | 對已驗證 subject 檢查選填或必填的請求綁定                                                     |
| [query/cursor.ts](query/cursor.ts)                                     | CursorInput、CursorContinuation                                                                                                 | 查詢所有者定義游標；null 表示本次查詢的遍歷終點                                               |
| [event/fact.ts](event/fact.ts)                                         | EventFact、VersionedOccurrence、isSupersededVersion、EventSubscription                                                          | 事件識別、來源時間及同一串流的版本比較                                                        |
| [time/calendar-day.ts](time/calendar-day.ts)                           | calendarDayTimestamp、isCalendarDay、utcDayMs、utcDayStart、utcDayKey、nextUtcHourOfDay                                         | Project、Repository 的里程碑及貢獻、Account、Content 與 LINE 匯入共用日期格式；不代表時段承諾 |
| [transaction/scope.ts](transaction/scope.ts)                           | transactionScopeBrand、TransactionScope                                                                                         | 不含 Firestore 實作的交易範圍協定                                                             |
| [transaction/unit-of-work.ts](transaction/unit-of-work.ts)             | UnitOfWork                                                                                                                      | 技術中立的共同提交、重跑與失敗傳遞契約                                                        |

依現有具名檔案使用公開能力，不新增根層 barrel 暴露全部構件。新增匯出須核對消費者與相容性；具名業務 operation schema、ID、HTTP metadata 歸來源 Context 的 contracts/operations/，詳細操作規則見 [Operation Contract](operation/README.md)。

## 命名規範

目錄與檔案採 kebab-case，型別與介面採 PascalCase，函式與值採 camelCase；命名反映協定責任，不使用 generic、common、helper 等模糊能力名稱。沿用 Principal、Subject、Actor、ResourceScope、TransactionScope、OperationContract 的既有語意；不因統一命名而改動已發布的 Operation ID 或傳輸格式。具體業務詞彙依來源 Context 的 language.md。

## 協定狀態與一致性管理

Core 不持有應用程式狀態、快取、Session、交易執行或事件投遞紀錄。各協定只描述責任邊界。

| 協定                    | 實際狀態或行為所有者                                                        |
| ----------------------- | --------------------------------------------------------------------------- |
| Principal               | 服務端認證機制建立可信身分；Account 管理帳戶事實，IAM 依可信 Principal 授權 |
| ResourceScope           | 來源 Context 解析實際歸屬、狀態與授權                                       |
| OperationContract       | 來源 Context 維護具名操作；Routes 驗證傳輸，Bootstrap 組裝                  |
| TransactionScope        | Bootstrap 接線，技術 Adapter 管理交易，來源 Context 維護業務不變量          |
| Command / Query / Event | 具名用例與事件由來源 Context 管理，技術投遞由 Infrastructure 管理           |

TransactionScope 的品牌型別只表達範圍，不證明交易已提交或具原子性；實際交易及回滾由整合測試驗證。禁止在 Core 建立全域 mutable registry、快取、Bus 實例或服務定位器。

## 共用身分與資源（Shared Kernel）

Principal 是已驗證身分的表示，並非執行驗證的函式；TypeScript 型別本身不能證明來源可信。expectedActor 只解析 expectedSubject，必須由正式服務端入口與已驗證 Principal 比對，不得將它視為登入或授權。isResourceField、resourceFieldSchema 與 resourceFields 僅驗證欄位格式；resourceSegmentSchema 接受 1 至 128 個 UTF-16 碼元，排除斜線與單獨的 `.`、`..`。asciiResourceIdSchema 只接受 ASCII 英數與 `_ : . -` 四種符號，同樣排除這兩個路徑片段。兩者均保留原值。publicSearch 只依指定欄位解析查詢值，不授予資源存取權。

現有 resourceKinds 包含 User、Enterprise、Organization、Team、Project、Repository，屬具體產品共用詞彙，不是完全中立的技術抽象。本文件將 resource/scope.ts 列為既有 Shared Kernel 候選／受控例外，不自行搬移或重新指定業務所有權。新增或變更種類前，MUST 盤點實際消費者、核對來源 Context（包含 Account、IAM、Repository 等實際相關者）的章程與具名跨域契約、驗證相容性與授權語意，並記錄共同治理決策。資源種類的清單不代表完整產品資源清冊，也不得自行擴充以涵蓋所有業務實體。

## 全域資源契約所有權

以下名稱描述責任。新增共用形狀依本文件的 Core 准入規則逐項證明，現有公開契約保持相容。

| 契約          | 現有落點與共用邊界                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ResourceRef   | 各來源公開契約持有穩定識別及解析規則；帳戶目錄的命中是查詢輸出。現有 ResourceScope 定位既有操作中的資源種類與 ID。現行治理作用域由來源依當前父資源或所有權解讀。[治理詞彙](../contexts/domain-map.md#resource-scope-與-business-capability)Core 的 ResourceRef 由 ResourceScope 與 Repository 的 LabelTarget 共用；來源決定 kind、ID 與必要識別範圍。名稱、路由、當前 Owner、可見性、版本和 SDK 文件參照各由實際契約承擔。 |
| ActorRef      | 沿用 Core Principal 傳遞已驗證 subject。若事件或稽核需引用行為人，引用本身只定位行為人，服務或委派語意由來源契約定義。信任來自伺服器認證入口。                                                                                                                                                                                                                                                                             |
| Authorization | IAM 負責有效資格，來源定義 Action、揭露面與業務政策。Repository Issue 讀寫與 Project 清單沿用 matchesExpectedSubject；角色、授權快照、拒絕口徑與稽核歸原所有者。                                                                                                                                                                                                                                                           |
| Query         | 重用 OperationContract 與具名查詢 Port。篩選、排序、授權範圍與結果由查詢所有者定義。收件匣的 URL 篩選、查詢 Port 與輸出沿用 Core 游標協定；帳戶目錄全域清單也使用 CursorContinuation。TanStack Query options 留在 App。                                                                                                                                                                                                    |
| Pagination    | 具名查詢持有排序、游標編解碼、查詢繫結、有效期及一致性。CursorContinuation 只承載續頁位置；Firestore cursor 與跨來源續讀狀態留在各層。                                                                                                                                                                                                                                                                                     |
| Event         | RepositoryEvent 等具名事件由生產者發布及版本化。Repository 指派、關閉、活動事件及 Repository 收件匣消費使用 Core 的事實與版本契約；事件內容、訂閱、交易確認和重送分別歸來源與技術投遞。                                                                                                                                                                                                                                    |
| Projection    | 消費者持有選材、輸出、覆蓋和生命週期；來源持有原始事實及版本。只有不同消費者需要同一純水位或版本形狀且語意一致時才抽取 Core 契約。Repository 收件匣已沿用同串流版本比較。跨來源涵蓋狀態、索引世代與水位待具名消費者證明共同語意；外部索引、倉儲表及 TanStack Collection 留在各自的 Port／Adapter 或 App。                                                                                                                  |

## 既有消費者的共用語意

- Conversation 以來源 kind 與 ID 比對政策目標，Account 綁定使用同一資源參照的 tuple 鍵。鍵維持既有序列化格式。Owner、歸屬世代、群組及授權仍逐項由來源或呼叫端核對。
- HTTP 與 RPC 依原始已驗證請求選擇固定或分派操作的輸出 Schema。Core 只選擇 Schema。Adapter 保留解析、認證、呼叫及狀態映射；Context 保留輸出及錯誤詞彙。角色、Scope 與資源授權仍由用例判定。
- Repository 以事件聯集推導訂閱的參數型別。發布與消費確認仍由既有可靠投遞機制執行。事件 ID 識別已成立的來源事實；消費者名稱識別投遞目標；來源聚合版本才用於同一串流的先後順序。Repository 收件匣以來源事件 ID 關聯派送，ConversationEvent 的 ID 則是可編輯或撤回的訊息身分，沿用其來源契約。跨 Context 因果欄位須有具名生產者及消費者再抽取。
- 必填與選填主體綁定各有純比對函式。Query 的游標終點只表示本次遍歷完成。需計算完整性或投影水位時，由實際查詢定義其來源、範圍及證據，再評估共用。

## 開發範例

| 需求                            | 安置                                             |
| ------------------------------- | ------------------------------------------------ |
| 共用已驗證主體表示              | core/identity/principal.ts                       |
| HTTP/RPC 共用契約形狀           | core/operation/contract.ts                       |
| 建立 Issue 的輸入輸出 schema    | contexts/repository/contracts/operations/        |
| 建立 Issue 的業務命令           | contexts/repository/application/                 |
| IssueClosed 領域與整合事件      | 來源 Repository 的 Domain／公開事件契約          |
| 角色政策或資源授權              | IAM 與來源 Context                               |
| LINE Token 驗證                 | infrastructure/integrations/line/authentication/ |
| Firebase Transaction 執行       | Infrastructure；Bootstrap 組裝交易               |
| 多個 Context 使用的交易範圍型別 | core/transaction/scope.ts                        |
| 前端 Query Keys 與錯誤回饋      | 來源 App Feature、app/feedback/                  |

上述安置描述責任，不要求建立新檔案或宣告未實作能力已完成。使用既有協定優先於新增通用抽象。

## 驗收

從公開函式與實際消費者核對格式、非法輸入及相容性。Operation 變更依 [操作契約指南](operation/README.md#操作識別存取與驗收) 驗證傳輸。交易、事件或身分協定變更另查相應用例及整合測試。

## 資源網址定位契約

[resource/location.ts](resource/location.ts) 只處理已有跨來源消費者的定位資料與編號語法。Repository 的 IssueRelation 與 Repository 收件匣的 AssignmentNotice 共用 RepositoryItemLocation。Repository 與 Project 的輸入共用 parseResourceNumber。

- **MUST** 用來源提供的當前 ownerId、repositoryId、資源集合與集合內 number 一起定位。相同編號可能出現在不同庫或集合。移轉後由來源提供新位置，持久引用仍採來源穩定識別。
- **MUST** 對已解碼的編號使用無前導零的十進位正安全整數。解析失敗回傳 undefined，由入口保留原有錯誤或 notFound。來源可另設上限。
- **MUST** 由 App 公開導覽入口組裝跨頁共用的目的地，保留原有路徑、query 與 fragment 契約。傳入未編碼參數，由 TanStack Router 負責編碼。只挑選必要欄位，避免把通知或搜尋內容帶入網址。
- **MUST NOT** 從位置推斷穩定身分、存在性或存取權。來源在讀寫時依目前資格重新判斷。

目前 Issue 與 Discussion 使用各自的詳情路徑，Pull Request 沿用清單的 pull 查詢與 pull-{number} 錨點。此契約不提供跨來源查詢、歷史網址轉址或新路由註冊。

## 公開名稱與轉址規格

[名稱契約](resource/namespace.ts)依來源提供的快照判斷名稱、占名與轉址。Core 不讀寫資料庫。[Account](../contexts/account/CONTEXT.md)負責個人與組織的 Username，包括 LINE 私聊註冊時占名、既有帳戶補填、改名與解析。其他命名空間的啟用與授權由各來源決定。

### 名稱與唯一範圍

| 名稱     | 輸入與正規化                                                        | 唯一範圍                                                                                                                                                    |
| -------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Username | 1–39 個 ASCII 英數字元，可在英數之間插入單個連字號，總長包含分隔符  | User 與 Organization 共用全平台的同一個鍵，不加入帳戶類別、LINE Channel 或工作區                                                                            |
| Slug     | 1–100 個 ASCII 英數字元，分隔符可為單個連字號或底線，總長包含分隔符 | Repository 依 User 或 Organization 分區，Team 依所屬 Organization 或 Enterprise 分區，Enterprise 在平台 enterprises 集合內唯一。不同集合與不同 Owner 可同名 |

- **MUST** 傳入已解碼一次的單一路徑片段。先檢查語法再轉小寫，拒絕空白、前後或相鄰分隔符、非 ASCII 字元與編碼殘留。無效值回傳 `undefined`，不從顯示名稱自動改寫產生。
- **MUST** 以 `namespaceEntry` 取得正規名稱與邏輯唯一鍵。根名稱避開系統保留字，包含現有頁面、API、靜態資產及規劃中的 users、orgs、settings。新增根路由時先檢查既有占名與歷史綁定。保留字只限制根名稱。
- **MUST** 子資源鍵包含 Owner 的穩定種類、ID、集合與 Slug。Owner 改名不更換子資源鍵。邏輯鍵的 JSON tuple 僅供精確比對，持久化由 Adapter 選擇安全表示。
- **MUST NOT** 用公開名稱取代 UID、LINE 綁定、ResourceRef 或來源授權。既有 Repository 顯示名稱、Wiki Unicode 路徑及集合內編號仍由原契約管理。

### 占名與改名

`planNameChange` 接收命名空間、穩定目標、來源目前名稱、申請值與同一交易快照。首次設定時目前名稱為 `null`。快照只需讀取涉及的鍵，值為穩定 ResourceRef 時代表已占用，`null` 代表確認尚未占用，未讀取的鍵不可推定為空。

| 結果           | 來源應用行為                                                         |
| -------------- | -------------------------------------------------------------------- |
| `bind`         | 將新鍵綁至同一目標，更新唯一現名並保留舊綁定。原目標可改回自己的舊名 |
| `unchanged`    | 現名綁定正確且申請值正規化後相同，不建立別名或事件                   |
| `invalid`      | 名稱、保留字、目標或作用域不符，拒絕寫入                             |
| `conflict`     | 另一目標持有現名或歷史名稱，拒絕寫入                                 |
| `inconsistent` | 必要讀取缺失或來源與綁定矛盾，停止並重新核實，禁止覆蓋               |

- **MUST** Account 處理 Username 時，在同一交易驗證操作者、目前目標、名稱版本與涉及的唯一鍵，再提交現名與綁定。競爭同名只允許一個目標成功。失敗不留下占名或成功事件，結果不明時依來源意圖及已提交狀態對帳。
- **MUST NOT** 釋放歷史鍵給其他目標。刪除後舊鍵仍保留且停止解析。移轉跨 Owner 的子資源在來源建立移轉契約前不得自動跨作用域轉址。

### 單次轉址

- **MUST** 來源先用輸入鍵查穩定目標，核實其仍存在、當前作用域與查閱資格，再提供現名和綁定給 `resolveName`。現名與輸入鍵須同時指向該目標。缺失、失效、衝突或未授權時不揭露目的地。
- **MUST** 完全符合現名時回傳 `current`。大小寫不同或歷史名稱回傳 `redirect` 和最新片段。例如 ming 改為 ming-wang 再改為 wang，兩個歷史鍵都直接解析到 wang。改回 ming 時不會形成轉址環。
- **MUST** 路由端逐層核實 Owner 與子資源後一次組合站內目的地，只保留該頁允許的查詢和錨點。避免永久快取可變名稱。Core 不接收任意轉址 URL，也不執行 HTTP 回應。

[Core 契約測試](../../tests/contract/resource-namespace.test.ts)只驗證快照上的判斷。Username 的原子占名、版本、歷史綁定與重送收據見 [Account 一致性邊界](../contexts/account/model.md#username-一致性邊界)。新增命名空間仍須由來源驗證競爭、重送、首次設定及路由與 LINE 分享相容性。

<a id="architecture"></a>

## 架構與責任

### 責任與依賴

Operation 定義輸入輸出 → 傳輸 Adapter 解析請求；傳輸 Adapter 解析請求 → Context 判定業務規則；Infrastructure （實作）→ 交易協定。

[Operation](operation/README.md)

[本層職責矩陣](README.md) · [跨層依賴](../../docs/development/architecture.md) · [設計取捨](#spec-設計決策)

<a id="spec"></a>

## 驗收規格

### 使用需求

各入口能以同一套協定描述操作、身分和交易，來源用例仍可獨立決定資源資格。 範圍見[本層責任](#architecture)。

### 驗收案例

依[驗收指南](../../docs/development/workflow/pnpm.md)選擇適用入口。

同一來源串流提供兩個有序版本 → 消費者能依該串流順序辨識新舊；不同來源串流提供相同版本號 → 不能據此判定兩筆事實相同或互相覆蓋。

### 延伸驗證

以已驗證身分但缺少資源資格的案例，確認 Operation 驗證資訊不會授予存取權。

<a id="spec-設計決策"></a>

### 設計決策

以不透明 TransactionScope 傳遞同一交易的參照，避免來源 Port 綁定 Firestore。版本排序只在同一來源串流內有意義。

## 施工順序

### 變更時的建議順序

找出共用協定的實際消費者及各自的相容性要求 → 對照公開型別、重新匯出及動態匯入，核對依賴允許清單；對照公開型別、重新匯出及動態匯入，核對依賴允許清單 → 依驗收案例對照變更前後結果；依驗收案例對照變更前後結果 （未覆蓋條件）→ 記入核對清單。

## 待核對

### 後續變更時核對

- [ ] 以已驗證身分但缺少資源資格的案例，確認 Operation 驗證資訊不會授予存取權。
- [ ] 依[驗收案例](#spec)記錄「不同來源串流提供相同版本號」的重現步驟、實際結果與證據位置。
