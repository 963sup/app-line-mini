# 資源投入與帳務 · 領域模型

區分人力、財務、實體、資訊與無形資源的可用量、承諾和實績。出勤由 Workforce 判定，群組能力由 Channel 判定。

[模組清冊](README.md) · [領域模型](resource.model.md) · [不變量](resource.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

### 使命與責任邊界

讓需求提出者與資源管理者知道可投入什麼、已承諾什麼及實際發生什麼。

- **自主決策**　Human、Financial、Physical、Information、Intangible 用於區分人力、資金、物品、資訊及受授權的 AI 能力。實際裁決按已接線的來源；Physical 尚為候選。
- **協作邊界**　IAM 提供身分，Channel 管理群組綁定，Repository 提供來源資格與目的作業。使用事實不自動成立給付、公告或專案收錄。

### 業務情境與驗收依據

資源是企業依權責取得、配置與使用的營運投入。Enterprise 負責策略與治理，Organization 協調組織資源，Repository 執行具體作業，Resource 提供作業所需投入。治理作用域依[領域地圖](../../src/contexts/domain-map.md#resource-scope-與-business-capability)。

| 維度                                          | 核心問題                                   | 來源責任                                                                                                                                                                                           |
| --------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Human 人力](#domain-human-model)             | 誰能執行？具備哪些能力與可用時段？         | [Organization](organization.model.md#model)持有帳戶與名冊，[IAM](iam.model.md#scope)判定資格。排班由 Workforce 管理。                                                                              |
| [Financial 財務](#domain-financial-model)     | 可投入多少資金？用途受哪些限制？           | Resource.Financial 持有預算、撥配、消耗、財務意圖、費用、對帳與 Points 計畫、委派、餘額及不可變交易。Finance 與 Points 是保留的具名能力與歷史 Operation ID，不再是獨立 Context；原集合及交易不變。 |
| [Physical 實體](#domain-physical-model)       | 哪些設備、車輛、空間與物料可用？           | Physical 保留物品、持有量與異動歷史的候選語意；清冊沒有正式入口，預約僅有純判定及性質測試，尚無承諾寫入。                                                                                          |
| [Information 資訊](#domain-information-model) | 依據哪些文件、資料、證據與版次執行及決策？ | Resource.Information 持有檔案、不可變版次、知識條目及具名 Operation 與來源交易；Channel 持有群聊證據，Repository.Content 持有公告，Repository 持有作業與引用，授權依當前來源。                     |
| [Intangible 無形](#domain-intangible-model)   | 哪些 AI 能力可用？                         | Channel 持有推論額度、收集政策、證據與確認事項，Notification 持有摘要訂閱。                                                                                                                        |

現行 Workforce 已支援簽到、簽退、移動、休息、補卡、請假與查詢。人員能力與時段配置待確認。Workforce 負責群組目標解析、參與資格、候選範圍、場次、圍籬、重送、查詢及本人通知意圖。私訊是否可送仍須由投遞端重新核對。Repository 提供作用域與權限事實，保留 Activity 操作識別、觀測事實資料路徑及事件契約；Workforce 持有全域 activeCheckIns 配對指標。兩個入口共用[同一套用例](workforce.invariants.md#ports)。

以設備維修為例，Repository 持有維修作業與活動紀錄。[投入分析](#model-2)涵蓋合格技師、工資與材料預算、工具與零件，以及維修手冊、操作規範與歷史紀錄。

設備候選用例是 Repository 為作業預約共用設備。Repository 保有作業意圖、活動紀錄及資源承諾的引用。既有來源所有權沿用原契約。設備消費者與預約政策確認後，再定義具名操作及接線。

### Intangible 來源責任

推論額度與結算均由 Channel 裁定，Intangible 僅保留投入分類。以下依賴說明以 [Channel](channel.model.md#scope) 與 [Notification](notification.model.md#scope) 為準。

<a id="scope-4"></a>

#### 群聊與證據

核心子域「對話理解與證據把關」由 [Channel](channel.model.md#model) 持有。對話模組擁有政策、有效群聊來源與解析、候選、人工決定、已確認事項及完成時間、摘要訂閱與游標。群組作者提供證據，政策管理者核准用途，審核者判定候選，有資格的讀者查閱當前有效來源。[Account](iam.model.md#scope-14)提供群組綁定、Bot 在席與資源世代；LINE 與 OpenAI 提供技術接入。[模組](repository.model.md#model) · [Port](repository.invariants.md#ports)

群組訊息治理以對話模組的收集政策及用途授權為準。手動啟用後，對話模組可收集有限的授權文字、產生摘要並以私訊交付。 [群組訊息治理](../design/line/SECURITY.md)

對話模組是現有及舊世代快照的唯一寫入方。開啟自然語言抽取的群聊維護候選、支持來源與審核決定。每次確認重新核對目前的政策、操作者、修訂與支持來源；無法查證的候選不得確認或列入 Tools。Notifications 畫面接入對話模組的人工決策，Tools 合併已確認來源與目的域資源。詳見[一般訊息候選的交易邊界](../design/line/ARCHITECTURE.md#一般訊息的候選與人工決策)。

對話模組以獨立授權處理圖片、短檔與語音。解析後的文字與一般訊息共同支持候選，解析結果僅在來源仍有效時原子提交。[來源交易與保存](../design/line/ARCHITECTURE.md#媒體來源的交易與保存)

政策管理者可在同一世代恢復未完成的來源處理。媒體問答需另授權，回答在現行政策與來源版本核對後交付。[對照清單與驗收](../design/line/ARCHITECTURE.md#能力採用邊界)

每個群組政策可授權管理者訂閱每日私訊。對話模組界定可引用的文字窗口，提交時依群組政策時區與目的域當前未結狀態選取摘要項目，派送工作保存定位及請求指紋，詳見[每日摘要與未結提醒](../design/line/ARCHITECTURE.md#每日摘要與未結提醒)。

停用針對查詢回傳的政策世代。新綁定只可接替已失效的舊政策。Tools 與提醒依各筆正式事項的來源決定可見性；其他來源等待處理不影響已確認事項。

撤銷政策時，以政策 ID 唯一記錄操作者、提交時間及結果；來源快照同時刪除。來源的解析失敗依可恢復性個別處理，詳見[操作與驗收](../development/integrations/line/conversation.md#診斷與重送)。

每日摘要訂閱僅由收集政策管理者讀取、啟用及取消。變更綁定政策識別與訂閱版本；緊接一次相同變更的重送可成功，其他過時請求保留原狀。[用例](../../src/contexts/communication/application/channel-prepare-conversation-operation.command.ts)

對話模組的確認成立對話判斷。Repository 的 Issue、Finance 的核銷及知識條目的發布，各由目的端按自己的身分與不變量提交。Notifications 提供審核畫面，技術派送結果由 LINE 交付記錄保存。[Domain Map](../../src/contexts/domain-map.md) · [移交映射](../../src/contexts/responsibility-transfer.md)

可以開始或繼續收集的範圍為具管理資格、在席已綁定且未封存的組織 Repository。外部附件呼叫沿用原政策及實際來源版本。[收集範圍](../../src/contexts/communication/application/channel-permits-conversation-policy.query.ts)

<a id="scope-5"></a>

#### 對話日期與提醒

僅處理已確認的對話來源。沿用原有 scheduleCalendarEntries 文件鍵及歸屬世代，拒絕讀寫無對話來源的舊資料。行程可待定日期，提醒需要有效日期。取消或完成後禁止改期。獨立行程、獨立提醒及正式時段 API 已移除，歷史資料保留並繼續阻止空庫刪除。

<a id="language"></a>

## 業務用語

### 核心詞義與易混淆概念

| 詞彙                | 適用語意                                   |
| ------------------- | ------------------------------------------ |
| Demand 需求         | 在指定期間所需投入及條件。                 |
| Capacity 容量       | 指定單位及期間的承載上限。                 |
| Availability 可用性 | 當前限制與承諾下能使用的部分。             |
| Commitment 承諾     | 已成立、需履行或明確解除的義務。           |
| Usage 使用          | 實際投入的事實。                           |
| Consumption 耗用    | 因使用而減少的數量。                       |
| Settlement 結算     | 依有效依據確認的應收、應付或耗用結果。     |
| Evidence 證據       | 支持判斷的來源與版次。                     |
| Conversation 群聊   | 受群組、政策世代及有效窗口限制的訊息快照。 |

### 用語對照與操作語境

| 詞彙                | 定義                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------ |
| Resource 資源       | 作業可取得、配置或使用的投入。                                                       |
| Actor 操作者        | 發起操作並接受授權判定的主體。技師在排班時是人力配置對象，在本人簽到時是 Actor。     |
| Action 操作         | 具名的業務意圖，例如預約設備、領用設備、對當次作業簽到。                             |
| Allocation 資源分配 | 將資源指向指定用途的安排，依來源核定條件判斷是否形成承諾。設備預約是候選例子。       |
| Activity 活動紀錄   | 作業中已發生的事實，例如成功簽到或簽退。後續審核可引用為證據，原始事實仍由來源持有。 |

<a id="model"></a>

## 模型與生命週期

### 能力與一致性邊界

| 能力                         | 模型依據               | 不變量與驗收條件                              |
| ---------------------------- | ---------------------- | --------------------------------------------- |
| [Human](#domain-human-model) | 人力、期間及承諾       | 配置尚待獨立容量來源，出勤另由 Workforce 管理 |
| Financial 支用               | 預算世代、意圖及帳本   | 必要扣抵與發放共同成立，建議值不構成給付      |
| Physical 清冊（候選）        | 物品與持有量           | 移交保留所有權，預約判定不代表承諾            |
| Information 引用             | 檔案與固定版次         | 版本固定仍須查讀權                            |
| Channel 推論                 | 已用量、最大預留與額度 | 超額拒絕，結果不明保留預留                    |

以下依[章程](#scope)區分來源與衍生結果。驗證時固定身分及版本，分別比較成功、拒絕和重送後的狀態。

<a id="model-2"></a>

### 營運投入

依[章程](#scope)辨識來源，再用五個問題分析一次作業。表內含候選概念，交付範圍見[產品成果](#prd-4)。

| 問題                        | [Human](workforce.model.md#domain-attendance-model) | [Financial](#domain-financial-model) | [Physical](#domain-physical-model) | [Information](#domain-information-model) | [Intangible](#domain-intangible-model) |
| --------------------------- | --------------------------------------------------- | ------------------------------------ | ---------------------------------- | ---------------------------------------- | -------------------------------------- |
| Demand 需要什麼？           | 角色、技能、人數、時段                              | 用途與金額                           | 規格、數量、空間                   | 適用內容與版次                           | 群聊問答與摘要                         |
| Availability 現在可用多少？ | 合格人員與剩餘人時                                  | 可用額度                             | 庫存、設備狀態與時段               | 可存取且仍有效的版本                     | 有效授權與剩餘額度                     |
| Commitment 已承諾什麼？     | 指派與排班                                          | 撥配或預留                           | 預約                               | 指定引用版次，通常不排他                 | 收集政策及訂閱                         |
| Usage 實際用了什麼？        | 作業參與                                            | 支出                                 | 領用、耗用                         | 讀取、引用                               | 模型推論                               |
| Evidence 如何驗證結果？     | 參與紀錄、核定工時                                  | 裁決、交易紀錄                       | 移交、歸還或扣庫紀錄               | 來源、版次與產出                         | 來源引用與審核紀錄                     |

逐項確認識別、適用資格、容量單位、治理責任與結果。各來源的所有權、生命週期與一致性邊界不同，五類模型各自定義規則，不共用 Resource 聚合或基底類別。

<a id="model-3"></a>

### 共用設備預約

候選流程。

Repository 為作業提出預約 → 資源來源核對資格與時段；資源來源核對資格與時段 （可承諾）→ 保存預約；資源來源核對資格與時段 （無法承諾）→ 回傳拒絕或衝突；保存預約 → Repository 關聯預約識別。

排他設備的時段衝突與預約成立由設備來源在同一一致性邊界判定。設備、作業與預約各有獨立識別。[清冊領用與歸還](#domain-physical-model-1)獨立於預約。

### 人力與簽到

[Human](#domain-human-model) 保留人力容量分類，尚無獨立配置承諾。技師本人以 Actor 身分對一次作業提出簽到或簽退。接受後由 [Workforce](workforce.model.md#model) 維護場次與觀測事實。人力占用、工時核定與發放資格依各自規則判定。本人通知意圖須綁定該次操作者與歸屬世代，[重送](workforce.invariants.md#ports)不新增事件。

[Channel 群組互動](../../src/contexts/communication/application/channel-group-check-in.command.ts) 依歸屬、在席及能力窗口選出唯一目標；[Workforce](../../src/contexts/operations/application/workforce-eligible-participation.query.ts) 決定參與資格。多個合格目標時拒絕自動選擇。

#### Information Inventory and Fixed References

- **MUST** query according to trusted identity and current source permissions first. Readable empty repositories return empty inventories; lack of permission retains the source's invisible result.
- **MUST** project file identifier, title, current revision identifier, and revision number from Resource.Information file, sorted by title then file identifier. The inventory contains neither body content, object paths, nor authorization snapshots.
- **MUST** verify source, scope, asset, and revision for fixed references. Reject incorrect repository, incorrect file, missing revision, and revocation; do not substitute the latest revision.
- **MUST** retain relationship ownership in Issue, verifying operation, source permissions, ownership generation, and specified revision in the same write transaction. Revalidate according to current source policy after transfer; historical references grant no new permissions.
- **MUST NOT** change operation identifiers or data shapes of existing File lists, history, downloads, or Issue evidence.

#### Financial Capacity and Transaction Evidence

- **MUST** calculate available points as nonnegative safe integers under the same budget identifier and generation. Capacity must not be negative after deducting unreclaimed child allocations and direct consumption; previously consumed child amounts are not deducted again from the parent.
- **MUST** project only budget scope, two generations, version, capacity, allocation, direct consumption, and available quota in the capacity summary. Finance separately authorizes current and historical rates.
- **MUST** have Points verify current eligibility, issuer, and holder within the original transaction, then check transaction ID, source organization, and financial intent. Named reconciliation receipts disclose only transaction identifiers, types, deltas, and original transaction references.
- **MUST** check issuance identifiers, positive safe integer amounts, and direction. Reversal requires a different identifier, equal opposite delta, and correct original transaction reference. Unauthorized or absent receipts retain forbidden; contradictory evidence returns mismatch.
- **MUST NOT** adjust budget and ledger write boundaries, authorization, retries, reversal restoration, or original-currency settlement policy. Financial does not introduce ledgers or cross-domain writes.

<a id="cases"></a>

## 情境與判斷

### Target Collaboration

The diagram represents business responsibilities. Dashed lines indicate unwired capabilities and solid lines current collaboration. Governance levels do not determine code dependency direction.

- Enterprise -.Governance policy.-> Resource; Organization -.Allocation needs.-> Resource; Repository -.Equipment and quota needs.-> Resource.
- Financial includes budgets, intents, settlement, and an independent Points ledger; Information (authorized summaries, specified revisions) → Operational references.
- Repository.Action (participation intent) → Workforce; Workforce (authorized records) → Repository.Activity; LINE group (verified interaction) → Workforce.
- Physical resources.

Each resource type determines availability and commitment according to its own [Model](#model). Enterprises or organizations with independent use cases may call named capabilities according to governance scope. Current Human check-in still uses the specified Repository as operational scope.

### Transactions and Events

- MINI App or group entry point → Original transaction: Verified operation
- Original transaction → Source and storage interfaces: Check current identity, target, and permissions
- When applicable: Authorization passes
  - Original transaction → Workforce: Participation intent and authorization snapshot
  - If: New operation succeeds
    - Human → Source and storage interfaces: Stage session, pointer, receipt, event, and required pending deliveries
  - Otherwise: Retry or reject
    - Human → Original transaction: Existing result or rejection reason
- When applicable: First processing of group interaction
  - Original transaction → Source and storage interfaces: Record interaction result and stage reply
- Original transaction → Source and storage interfaces: Atomic commit
- Original transaction → MINI App or group entry point: Committed result

Transaction exceptions roll back the complete write. Independent consumers handle processing after commit; delivery failures retry through existing event mechanisms. Finance uses eligible check-out observations, with financial decisions retained by the [Consumer](../../src/contexts/operations/application/resource-receive-checkout.handler.ts).

### Data Authority

[Workforce Collection Inventory](../../src/contexts/collections.json) registers humanParticipation for movement, breaks, attendance correction, and leave. New operations share [Source Authorization](../../src/bootstrap/operations/workforce/workforce-human.server.ts) with [Repository.Action](../../src/contexts/operations/application/workforce-eligible-participation.query.ts) and Activity, rechecking eligibility in the same transaction. [Human Use Cases](../../src/contexts/operations/application/workforce-manage-human.command.ts) coordinate reads and writes; leave and attendance correction share [Review and Withdrawal Rules](../../src/contexts/operations/domain/workforce-review-request-review.policy.ts). Workforce determines participation transitions and owns the global activeCheckIns pointer; existing Activity observations and events retain the [Repository Inventory](../../src/contexts/collections.json) and original transaction. This division does not authorize other Contexts to read or write collections directly. See [Data Design](#design-2) for identities, generations, and historical retention.

<a id="cases-4"></a>

### Current Operations

The following use `repository.activity.` as a common prefix. Field types and formats follow [Public Operations](../../src/contexts/operations/contracts/workforce-activity-repository-activity.contract.ts) and [Input and Output Validation](../../src/contexts/operations/contracts/workforce-participation-schemas.schema.ts). Self is obtained from trusted identity, and operation scope includes `ownerId` and `repositoryId`.

| Operation       | Key Inputs                                                     | Observable Result after Success                                                                                                 |
| --------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `checkIn`       | `requestId`, optionally expected Owner generation and location | Returns `ok`. Reread shows a new session and valid personal pointer                                                             |
| `checkOut`      | Same as above; MINI App must specify `sessionId`               | Returns `ok`. Original session has check-out time and original pairing is removed                                               |
| `list`          | Optional person, start/end times, session identifier           | Returns archive state, generation, management eligibility, personal current session, cross-repository hint, and visible details |
| `participation` | Optional person and start/end times                            | Returns deduplicated, sorted personnel list and daily check-in counts                                                           |

[LINE Group Commands](../../src/contexts/communication/application/channel-group-check-in.command.ts) resolve a target using binding and event time; check-in and checkout open the app, while break uses `requestedAt`. Unbound, disabled, unauthorized, or multiple eligible targets return `unbound`, `disabled`, `forbidden`, and `ambiguous`, respectively. Unidentified self returns `unauthenticated`.

### Write Acceptance

| Scenario                                                                                             | Expected Result                                                                                                                       |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Only repository summary or external collaborator read access, without self or membership eligibility | `forbidden`. No session reads or attendance                                                                                           |
| Specified expected generation differs from current generation                                        | `conflict`; old receipts cannot be retried across generations                                                                         |
| Already successful and authorization remains valid; retry same request and intent                    | Reuse successful result even if repository is archived. Sessions and events are not duplicated                                        |
| New-format receipt with same key but different intent fingerprint                                    | `conflict`. Legacy receipts are compared by existing action, specified session, and generation                                        |
| New mutation after archival                                                                          | `conflict`. Do not fabricate check-out                                                                                                |
| Same person checks in concurrently across two repositories, both remaining valid                     | At most one succeeds; other returns `conflict`, and reread shows only one valid pointer                                               |
| No check-in, check-out in another repository, mismatched specified session, or corrupted pointer     | `conflict`. No new success facts                                                                                                      |
| Group check-out request predates current check-in                                                    | `conflict`. Equal times can pair; check-out time is not earlier than check-in                                                         |
| Check in again at an eligible repository after original source becomes invalid                       | Pointer may be replaced; old session and original ownership remain unchanged                                                          |
| Failure during commit                                                                                | Entire transaction rolls back. If the result is unknown, retry using original request identifier and reverify eligibility and receipt |

Business rejection writes no success sessions, success receipts, or activity events. Groups may separately record rejection and reply. See [Pairing Design](#design-3) for full valid pairing decisions.

#### Location Boundary

Skip geofencing when no radius is configured. When enabled, let `r` be radius, `d` distance, and `a` accuracy, all measured in meters; apply [Geofence Rules](../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts) in order.

| Condition            | Result                    |
| -------------------- | ------------------------- |
| Distance unavailable | `location-required`       |
| `d − a > r`          | `outside-geofence`        |
| `d + a > r`          | `location-inaccurate`     |
| `d + a ≤ r`          | Continue pairing decision |

### Query Acceptance

- **MUST** limit personnel scope according to current eligibility. Ordinary users query only themselves, while managers can filter by members. Specified receipt sessions return only the person's own matching records.
- **MUST** apply `[from, until)` by check-in time. General details list at most 50 records in descending check-in time order; current pairing is resolved separately.
- **MUST** split days using `Asia/Taipei`. Full statistics exceeding 5,000 records must error rather than representing truncated results as complete.
- **MUST NOT** reveal other-repository sessions or coordinates through valid pairing hints.

### Acceptance Thresholds for Candidate Capabilities

| Category                          | Evidence Required before Activation                                                                                         | Still to Decide                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Workforce allocation              | Assignment and actual participation independently traceable; original allocation identifiable without check-in              | Scheduling source, cross-operation conflicts, effects of leave on allocation                  |
| Additional financial reservations | Retrying the same spend does not consume capacity twice, and rejection leaves no partial deduction                          | Reservation and release timing, retain [Existing Capacity and Transaction Boundaries](#cases) |
| Physical equipment                | Verify exclusive contention, retries, and reconciliation using [Equipment Acceptance Table](resource.invariants.md#ports-4) | Time-range endpoints, cancellation, maintenance periods, and authorization policy             |
| Information references            | Updating documents does not rewrite fixed revisions; references cannot bypass source read authorization after revocation    | Revision retention, withdrawal, and disclosable fields                                        |

The above are traceable test entry points. Candidate capabilities have no delivery acceptance yet.

## Resource · 領域與資料設計

### 設計取捨

資源配置回答「已承諾給誰」，實際使用回答「發生了什麼」。例如，技師獲得指派後可能未到場，設備已預約也可能尚未領用。兩種事實需要分別保留識別、時間及來源證據。

五類資源的競爭條件不同。共用[資源參照](../../src/core/resource/resource-ref.core.ts)時保留來源命名空間與作用域。各模型自行定義數量、時間、狀態與合法操作，避免用同一個 `available` 欄位同時表示排班、餘額、庫存及讀權。

<a id="design-2"></a>

### 現行參與資料

| 資料                     | 識別與主要內容                                                                                                             | 保存與一致性                                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 場次 `CheckInSession`    | `repositoryId / ownerId / sessionId`，含 `subject`、`ownerGeneration`、`checkedInAt`、可選的 `checkedOutAt` 與兩次定位快照 | 位於 `repositories/{repositoryId}/activityOwners/{ownerId}/activitySessions/{sessionId}`。簽退更新原場次 |
| 有效指標 `ActiveCheckIn` | `activeCheckIns/{subject}` 指向庫、Owner、場次與世代                                                                       | 以全域 User 為競爭鍵。簽到設定，簽退刪除。替換失效指標時保留舊場次                                       |
| 操作收據                 | 同一 Activity Owner 下的 `receipts/{eventId}`，保存世代與意圖指紋                                                          | 事件鍵依序取 `activity`、庫、Owner、本人、`requestId`。簽到時事件鍵也是新場次 ID                         |
| 群組互動（Channel）      | `lineGroupInteractions` 以 LINE destination 與事件識別去重                                                                 | 可保存拒絕結果，不是 Workforce 參與事實                                                                  |
| 公開事件                 | `activity.checked-in`、`activity.checked-out` 含事件、場次、作業、本人及發生時間                                           | 有企業歸附的簽退附帶歸附版本、Owner 世代及起訖時間。定位僅留在場次                                       |
| 參與日曆                 | 依授權可見場次的簽到日期彙整                                                                                               | 查詢時計算。人員去重，次數按場次計算                                                                     |

<a id="design-3"></a>

### 有效配對

下圖描述交易讀到的配對結果。來源恢復時重新解析仍存在的指標，歷史場次不因封存或移轉而自動簽退。

- 本人指標 （不存在）→ 無有效配對；本人指標 （識別或世代損壞）→ 衝突；本人指標 （格式有效）→ 來源授權與世代有效。
- 來源授權與世代有效 （否）→ 無有效配對；來源授權與世代有效 （是）→ 其他庫且已封存；其他庫且已封存 （是）→ 無有效配對。
- 其他庫且已封存 （否）→ 場次存在且本人、識別、世代相符且未結束；場次存在且本人、識別、世代相符且未結束 （否）→ 衝突；場次存在且本人、識別、世代相符且未結束 （是）→ 依作用域區分本庫或其他庫。

[來源解析](../../src/contexts/operations/application/workforce-active-participation.query.ts)保留「無有效配對」與「資料損壞」兩種結果，避免誤把損壞資料當作空位。本庫封存時可讀原配對，新增異動仍受封存限制。

<a id="design-4"></a>

### 快捷參與查詢與交易

此設計只增加本人快捷入口所需的授權讀取、介面與通知接線；不新增 Attendance Context、Redis 權威、Firestore 集合或新的簽到簽退寫入規則。沿用 [現行參與資料](#design-2) 及 [契約](workforce.invariants.md#ports)。產品旅程與錯誤恢復見 [PRD](#prd-3)。

- **本人有效場次查詢（來源 RPC 及快捷頁已接線）**：從可信 Session 取得 subject，在共同唯讀交易／快照讀取本人 ActiveCheckIn、來源當前資格、Owner 世代及原場次。不得由瀏覽器傳入任意 subject 或直接讀 Firestore 指標。僅在目前授權可披露時回傳 ownerId、repositoryId、sessionId、ownerGeneration、checkedInAt；作業顯示資訊由後續 UI 沿用已授權的來源讀取。區分無配對、來源不可操作、資料損壞／未確認。封存或撤權不得洩露來源細節，不得以讀取修復或刪除指標；現行具名契約及狀態見 [本人有效場次查詢](workforce.invariants.md#ports)。
- **可參與作業探索（來源 RPC 及快捷頁已接線）**：沿用授權資源探索，另以現有 Human 參與資格判定是否可操作（一般讀權不等於打卡資格）。候選為一個時才自動帶入；即使已取得候選仍在提交交易重驗資格及世代。
- **寫入**：重用 repository.activity.checkIn、repository.activity.checkOut；確認後以既有定位擷取及圍籬判定執行。簽到傳 ownerId、repositoryId、requestId、expectedSubject、expectedOwnerGeneration 與 location；簽退另傳來源解析的 sessionId。Actor 與時間由伺服器取得。原場次、全域有效指標、收據、事件仍按現有交易提交；同一意圖重送使用相同 requestId、作用域、世代與定位快照，禁止因逾時重新建立不同請求。
- **結果對帳**：現行寫入只回 status，成功頁不可使用瀏覽器時間推造場次。以現有收據鍵及來源授權重讀精確場次；若現行公開 list 無法可靠識別已提交的請求，補最小的本人收據查詢契約，不改寫歷史。重新開啟、恢復、切換帳戶時重新確認當前身分及意圖；未確認不得顯示成功或自動再打卡。
- **簽到／簽退本人結果通知**：通知屬於快捷入口的具名消費需求，非 Resource.Human 的新規則。由 Bootstrap 在快捷 Activity 成功來源交易內保存具名事件消費工作，消費者經已驗簽私聊設定、來源資格及收件人查核，安排單一本人通知工作，沿用 [LINE Outbox](../../src/infrastructure/persistence/messaging/messaging-line-outbox.server.ts)；不能從客戶端提供收件人，亦不得在交易中呼叫 LINE。以成功操作事件與固定通知種類建立穩定 retry key；收據重送不重建通知，群組入口既有回覆不被重複派送。保留相同收件人、內容及 retry key，遵守既有期限與重驗政策。未取得可用 LINE 綁定時保留成功紀錄並區分通知不可用，不能令通知失敗反向撤銷已成立打卡。正式 Channel、其他 Human 操作結果及精確跨頁對帳仍待驗收。

| 驗收面向     | 開發完成條件                                                                               |
| ------------ | ------------------------------------------------------------------------------------------ |
| 本人查詢     | 零／一個有效場次、封存、移轉、撤權、錯誤指標及其他人資料隔離；查詢不修改資料               |
| 資格及作用域 | 單一／多個／無可參與作業；一般訪客、有讀權但無參與資格、過期世代均不得寫入                 |
| 交易與重送   | 跨庫競爭最多一筆有效簽到；指定原場次簽退；拒絕無新收據、事件或通知；相同請求重送不重複效果 |
| 定位         | 圍籬、精度、缺少座標依既有契約；定位或傳輸失敗不偽造成功                                   |
| 通知         | 成功來源與必要通知工作原子提交；重送只一筆；派送未確認不改變參與事實；無權收件人不披露資訊 |

驗收須涵蓋快捷入口及本人通知的獨立可觀察案例。發布門檻及真機測試見 LINE 開發指南。

### 候選資料與責任

以下是討論資料所有權所需的最小概念，尚未建立集合或寫入契約。

| 模型        | 要區分的資料                                                 | 決策理由與待定邊界                                                                                                                  |
| ----------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Human       | 人員參照、技能、需求時段、人數、具名配置、實際場次           | 本人簽到不證明已排班。個人班表依指定日曆版本投影，配置與發布權責待定。現行請假與參與紀錄不推定工時                                  |
| Financial   | 預算作用域與世代、單位、額度、用途、預留或釋放結果、交易參照 | 預算可支用量與帳本餘額可能不同。沿用 [Finance](#domain-financial-model-7) 與 [Points](#domain-financial-points-model)，避免雙重扣減 |
| Physical    | 設備識別、治理範圍、可用時段、預約識別、作業參照             | 排他競爭以同設備與重疊時段判定。耗材按數量處理，無法直接套用設備預約                                                                |
| Information | 來源、資產識別、固定版次、用途及作業引用                     | 版本可固定，讀權會改變。檔案版次歸 Information，分支提交與 Wiki 修訂歸 [Repository](repository.model.md#scope)                      |

### 啟用條件

- **MUST** 先確認實際呼叫者、作用域、來源契約、拒絕結果及可重查的成功證據。
- **MUST** 對有競爭的配置定義一致性鍵、重送識別與失敗後的對帳方式。
- **MUST NOT** 在來源交接完成前新增第二個可寫權威，或以投影替代來源裁決。

若既有來源已能完成用例，直接沿用其公開契約。只有出現獨立決策與生命週期時，才依[責任移轉指南](../../src/contexts/responsibility-transfer.md)評估遷移。

### 人力紀錄

[Firestore 實作](../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-human.server.ts)以 Owner、儲存庫及歸屬世代的有序雜湊定位 `humanParticipation` 作用域。伺服器每次重新驗權，前端只提供預期本人與世代。

| 子集合   | 識別與用途                                                                                                     |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| records  | 建立時以本人與請求 ID 的雜湊識別。區間保存起訖，申請另存原因、狀態、決定人與時間                               |
| active   | 本人與區間種類的雜湊。移動和休息各自最多一筆開放區間。結束時驗證指定紀錄，再刪除指標                           |
| receipts | 每次成功命令建立不可變快照、目標識別及意圖指紋。與紀錄及指標同筆提交，相同意圖重送沿用原結果，同鍵不同意圖拒絕 |

補卡可引用本人同世代原場次，或直接補登完整時段。核准後查閱補正紀錄，原打卡明細、日曆、有效簽到指標及 Finance 事件維持原狀。漏簽退的有效場次仍需由本人簽退。

## 資源使用者與入口

人力以有效參與配對提供快捷簽到與簽退。選單只傳遞意圖，交易時重讀資格及位置限制。財務區分預算、請款核准與實付；資訊保留固定修訂；實體追蹤可用量及位置；無形資源依授權範圍提供能力。候選資料不作為現行寫入依據。

<a id="prd-3"></a>
<a id="prd-4"></a>

<a id="domain-financial-cases"></a>

## Finance 責任與限制

Resource.Financial is the sole source for budgets, financial intents, expense claims, Points programs, and ledger. Existing Finance and Points Operation IDs are compatibility names only. Models, use cases, contracts, and collection ownership belong to Resource; transaction Adapters preserve existing data paths.

### Domain modules

- [Expense claims](#domain-financial-expense-claim-cases)
- [Budgets](#domain-financial-budget-cases)
- [Disbursement intent](#domain-financial-disbursement-cases)

Verify authorization and evidence scope for manual expense approval.

#### Verify approval and actual payment evidence separately

Inspect expense case → Confirm approval from decision record; Inspect expense case → Confirm actual payment from payment evidence; Confirm approval from decision record (approval only) → Actual payment remains unverified.

- [ ] Verify evidence for approval and actual payment separately, including operation and test paths.

<a id="domain-financial-budget-cases"></a>

## finance / budget · Budgets

Direct references: [operate-budget.ts](../../src/contexts/operations/application/resource-operate-budget.command.ts), [operate-disbursement.ts](../../src/contexts/operations/application/resource-operate-disbursement.command.ts), [receive-checkout.ts](../../src/contexts/operations/application/resource-receive-checkout.handler.ts).

Verify budget generation, allocation, and available allowance.

Verify budget period and generation for an expense → Capacity 100: allocated 30, consumed 20; Capacity 100: allocated 30, consumed 20 (query available allowance) → 100 − 30 − 20 = 50; Capacity 100: allocated 30, consumed 20 (reduce capacity to 49, below total allocation and consumption) → Reject, original allowance unchanged; Verify budget period and generation for an expense (affiliation or ownership generation changes) → Do not reuse original allowance.

- [ ] Verify budget period to which an expense belongs, including operation and test paths.

<a id="domain-financial-disbursement-cases"></a>

## finance / disbursement · Disbursement intent

Delivery transaction first checks checkout evidence, session identity, and start/end times. Stop without creating a pending review record if any is invalid.

- Affiliation, Repository, and actor eligibility still valid? (No) → Do not create pending review record; Affiliation, Repository, and actor eligibility still valid? (Yes) → Same-generation Repository budget valid?; Same-generation Repository budget valid? (No) → Do not create pending review record.
- Same-generation Repository budget valid? (Yes) → Session already has pending review or later record?; Session already has pending review or later record? (Yes) → Do not create pending review record; Session already has pending review or later record? (No) → Create pending, approved points null.

Deduplicate by enterprise ID and session ID. Enterprise affiliation and Repository ownership generations must both match; Repository unarchived; actor still on roster with full Repository read access. If a rate is configured for the Repository budget, fix rate and estimate upon creation. Do not backfill when eligibility or budget mismatches; retry transient storage failures. Pending review neither reserves allowance nor awards points. [Checkout review](resource.invariants.md#domain-financial-governance) · [Approval and execution](#domain-financial-disbursement-cases)

Verify payment requests, checkout review, and points transactions.

Financial intent approval (payment request) → Use fixed original amount; Financial intent approval (pending checkout) → Eligible reviewer specifies valid points; Use fixed original amount & eligible reviewer specifies valid points → Atomically consume budget and write Points transaction upon execution; Atomically consume budget and write Points transaction upon execution (replay after success) → No duplicate posting; external payment requires separate evidence, outside this operation.

Synthetic rate recommends 7 points per completed 15 minutes. Horizontal axis shows sampled time points.

Example estimate (7 points per completed 15 minutes): 0, 14, 15, 29, 30, and 45 minutes correspond to 0, 0, 7, 7, 14, and 21 points; recommended values are not actual payments.

- [ ] Distinguish payment intent from actual payment evidence, including operation and test paths.

<a id="domain-financial-expense-claim-cases"></a>

## finance / expense-claim · Expense claims

Direct references: [manage-conversation-expense.ts](../../src/contexts/operations/application/resource-manage-conversation-expense.command.ts), [manage-expense-claim.ts](../../src/contexts/operations/application/resource-manage-expense-claim.command.ts), [manage-personal-expense.ts](../../src/contexts/operations/application/resource-manage-personal-expense.command.ts).

Claimant retains draft and completes amount and currency; Expense governance verifies organization, fixed receipt, and source eligibility; Another effective Owner reviews the claim.

- [ ] Check whether a draft awaiting supplementary evidence can enter approval, including operation and test paths.

## Finance 統一語言

| 詞彙                    | 語意                                                                     |
| ----------------------- | ------------------------------------------------------------------------ |
| 費用草稿 Expense Draft  | 個人填寫或群聊確認的申報內容。可保留原始十進位字串，尚未進入審核。       |
| 費用申報 Expense Claim  | 組織成員送交獨立審核的原幣金額與固定收據。個人申報另指定承擔組織。       |
| 最小貨幣單位 Minor Unit | 申報金額的安全整數表示。TWD、USD 每元 100 單位，JPY 每圓 1 單位。        |
| 可審核 canReview        | 當前觀看者可審核這筆可讀的待核銷申報。已核准或拒絕的案件不可再審。       |
| 核准 Approval           | 獨立 Owner 對原申報金額與收據版次作成的核銷決定。                        |
| 結算 Settlement         | 實際支付或抵銷的核對，需獨立證明。                                       |
| Budget                  | 指定承擔範圍的 Points 授權容量，不是積分餘額。                           |
| Budget Scope            | 企業、組織與儲存庫構成的資源路徑。                                       |
| Budget Identity         | 資源路徑加上組織歸附及儲存庫所有權世代。相同路徑可以對應不同世代的預算。 |
| Allocation              | 上層額度撥配至合法下層；不發行積分。                                     |
| Reclaim                 | 收回下層未消耗且未再撥配的額度。                                         |
| Disbursement            | 指定承擔範圍與受益人的 Points 財務意圖；含請款、直接獎勵或簽退審核。     |
| Consumption             | 已確認 Points 發放對原預算的消耗，沖銷依原意圖恢復。                     |
| Reconciliation          | 授權核對 Finance 原交易引用與 Points 來源回執，不代表現金結算。          |

Checkout Review，已完成場次的待審紀錄 → 核定前尚無給付數量；Checkout Rate，儲存庫預算選用費率 （每個完整分鐘區間）→ 建案時固定費率快照及建議點數 Checkout Estimate；建案時固定費率快照及建議點數 Checkout Estimate → 核定數量與實際入帳各自獨立。

<a id="domain-financial-model"></a>

## Financial · 財務領域模型

財務資源是作業可依治理政策使用的預算、額度與資金。Resource.Financial 是財務領域模型、規則及具名用例的唯一實作位置。Bootstrap 綁定原 Finance、Points 授權、交易與資料介面；Financial 內部 Points 模組負責唯一帳本。以下描述營運投入的規則與來源分工。

| 領域概念        | 業務事實                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 預算            | 指定作用域與世代的容量、已撥配與已消耗額度，由 Resource 所有的原 Finance 集合保存；[預算模型](#domain-financial-model-7)決定。 |
| 撥配 Allocation | 作業取得的額度承諾。可用額度依 Finance 的預算與消耗事實查核，撥配本身不能證明已支付。                                          |
| 財務意圖        | 作業提出的請款或直接獎勵，具備用途、數量、受益人及來源證據。裁決依[財務意圖模型](#domain-financial-model-8)。                  |
| 交易            | 已確認的點數移動與餘額變更，歸 Financial 的 [Points 帳本](#domain-financial-points-model)。                                    |

Repository 保存作業意圖及來源結果的引用。預算額度、財務核准與已確認交易各自有證據；需要共同成功時，依來源契約共同提交。其他資金或付款能力依原來源政策判定。

### 財務能力範圍

以下為營運分析順序，實際核准與交易邊界依來源契約。Resource 不另建帳本。

| 階段                             | 關注的事實                                           |
| -------------------------------- | ---------------------------------------------------- |
| Funding、Budgeting               | 資金來源與注資、有限預算的設定與調整                 |
| Availability、Allocation         | 可用餘額、撥配與預留                                 |
| Authorization、Disbursement      | 支出用途、申請與審核、請款、支付或獎勵               |
| Settlement、Costing、Utilization | 交易確認與對帳、成本歸屬與計算、預算執行率及剩餘額度 |

注資、一般支付、結算與成本分析僅列為待確認需求。

### 容量與對帳邊界

- Finance （已驗證預算）→ Financial 容量摘要；Finance （意圖與具名交易識別）→ Points 授權查帳；Points 授權查帳 （已核對持有人與發行者）→ Financial 收據投影。
- Financial 收據投影 → Financial 金額與沖銷核對；Finance （核定金額與交易引用）→ Financial 金額與沖銷核對；Financial 金額與沖銷核對 （比對結果）→ Finance。

可用額度 = capacity − allocated − consumed。帳戶餘額與可用額度各自查詢。虛擬點數與原幣金額分開核對。[驗收規格](#cases)

### 模型、用例與來源交易

| 語意                                               | 權威純模型                                                                                             | 來源交易                       |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------ |
| 容量與摘要                                         | [capacity.ts](../../src/contexts/operations/domain/resource-financial-capacity.vo.ts)                  | Finance 預算查詢               |
| 預算識別、世代、撥配、耗用、費率                   | [budget.ts](../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts)               | Finance 預算及支用交易         |
| 財務意圖、裁決／撤回／沖銷規劃、核定金額、簽退試算 | [disbursement.ts](../../src/contexts/operations/domain/resource-financial-disbursement.entity.ts)      | Finance 審核與 Points 共同提交 |
| 原幣金額與精度                                     | [expense-amount.ts](../../src/contexts/operations/domain/resource-financial-expense-amount.vo.ts)      | Finance 原幣核銷               |
| 費用提交、重送、獨立審核及原幣彙總                 | [expense-claim.ts](../../src/contexts/operations/domain/resource-financial-expense-claim.aggregate.ts) | Finance 費用來源               |
| 待補證據草稿及轉正                                 | [expense-draft.ts](../../src/contexts/operations/domain/resource-financial-expense-draft.entity.ts)    | Finance 草稿與核銷來源         |
| 確認交易與沖銷對帳                                 | [receipt.ts](../../src/contexts/operations/domain/resource-financial-receipt.vo.ts)                    | Points 授權查帳，Finance 對帳  |

[預算用例](../../src/contexts/operations/application/resource-operate-budget.command.ts)先查來源資格、世代及重送收據，再由 [planBudgetChange](../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts) 判定各命令的預期版次、父子容量與費率轉移。首次撥配的子預算從第一版開始，父子與收據共同提交。父子預算的撥配與消耗不可重複扣減；原始世代及版次須一致，費率試算不能授權發放。原幣與 Points 不隱式換算。來源用例維持 [Finance 規則與交易](resource.invariants.md#domain-financial-ports) 及 [Points 帳本](resource.invariants.md#domain-financial-points-ports)，不建立 Resource 平行帳本。

### expense-claim

- Expense Claim （庫內）→ 組織、Repository、歸屬世代與 ID；組織、Repository、歸屬世代與 ID → 同庫 File ID 與固定 Revision ID；Expense Claim （個人）→ 提交者與 ID。
- 提交者與 ID → 個人檔案固定版次；同庫 File ID 與固定 Revision ID → 保存原幣與正的安全整數最小單位；個人檔案固定版次 → 保存原幣與正的安全整數最小單位。

表單與草稿最多九位整數 （TWD 或 USD）→ 小數最多兩位；表單與草稿最多九位整數 （JPY）→ 只接受整數；直接申報 API → 沿用最小單位整數契約；顯示金額 → 保留全部有效位數。

可讀清單的 canReview 僅限待核銷、另一位有權 Owner、庫未封存且版次可安全遞增。核准或拒絕即結案，固定原額與收據。提交、讀取、核准均重查收據，失效仍可由有權審核人拒絕。封存庫禁止變更。

Channel 持有群聊確認與來源資料。Finance 持有待補證據草稿與正式申報，Resource.Information 持有固定收據版次。結算、換匯、總帳、保存協議及更正流程待另案。

Resource.Financial 從當前來源快照判斷組織資格，並固定申請的 Repository 歸屬世代。相同來源收據可被不同命令引用，各命令只在自己的核銷範圍建立事實。

### 待補證據草稿

群聊報帳保留原始金額字串、幣別與描述。採納和正式申報共用非空、最多 512 個 UTF-16 單位的描述限制。超限保留待確認來源，不截斷或建立草稿。人工確認只建立待補證據草稿，正式申報須提交固定收據版本並通過現有 Finance 規則。確認主體僅供查閱限制，未推定為原申請人。[程式入口](../../src/contexts/operations/application/resource-manage-conversation-expense.command.ts)

申報人從同庫選擇 File ID 與 Revision ID。Resource.Financial 在原 Finance 交易重驗來源與歸屬、查核收據、移除草稿並建立待核銷案件。案件保留來源版本、原幣與原始金額字串，並按既有契約保存確切整數最小單位。收據仍有效時，同版重送沿用案件。另一版收據回傳衝突。獨立核銷沿用 Finance 公開操作。來源撤回或固定收據失效時，群聊 Tools 停止披露該列，正式申報保留在原組織。

[個人草稿](../../src/contexts/operations/application/resource-manage-personal-expense.command.ts)編輯與附收據先核對提交者、ID 與版次。送出後保留原草稿版次，重送須同提交者、同 ID、同承擔組織且同草稿版次。缺少原始版次的既有申報只供查閱與審核，重送回傳衝突。

直接申報使用者可在送出前調整表單，選定同庫固定收據後採用既有申報操作。正式案件沿用固定原幣、原額與收據規則，群聊採納之正式案件也進入同一核銷清單。

<a id="domain-financial-model-6"></a>

### 核准費用彙總

[核准費用彙總](../../src/contexts/operations/application/resource-summarize-approved-claims.query.ts) `summarize` 接受至多 30 筆明確申報引用，逐筆沿用單筆讀取的組織成員、來源完全讀權、申報人或核銷者資格及固定收據查核。只統計仍可讀的核准申報，依原幣回傳件數與十進位最小貨幣單位字串。彙總涵蓋提供的引用。

<a id="domain-financial-model-7"></a>

### budget

[BudgetScope](../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts) = enterpriseId + 選填 organizationId + 選填 repositoryId。BudgetIdentity 加上歸附及庫所有權世代，唯一定位預算。

- capacity、allocated（未收回的直接子層額度，含已花費）、consumed（本層直接消耗）均為非負安全整數。`available = capacity - allocated - consumed ≥ 0`。
- 撥配、收回、歷史回收同時更新父 allocated 與子 capacity，按企業及 requestId 存不可變回執。歷史額度依原父層 Owner 資格讀取及回收，已消耗或仍分配部分不可回收。新世代另建。

由子層推導父層，庫保留原歸附世代，組織上接企業根。缺組織時歸附世代為 0，缺庫時歸屬世代為 0。父 allocated ≥ 任一直接子層完整 capacity（含消耗、再撥配）。來源不一致拒絕撥配或回收。設定或停用費率須有有效預算。

Repository 預算可附帶 Checkout Rate，版次取自設定成功時的預算版本。設定與回執共同提交，不動父層或已消耗額度。後續撥配、發點及沖銷保留費率版次。停用移除現行設定，歷史案件保留快照。新歸屬世代不繼承原設定。

<a id="domain-financial-model-8"></a>

### disbursement

請款與直接獎勵以企業 + UUID 識別，固定預算路徑與世代、受益人、數量、用途、申請人及請款的同庫固定收據。

初始 → pending: Request；初始 → executed: Reward；pending → executed: 批准；pending → rejected；pending → withdrawn；executed → reversed: 完整沖銷。

executed 必有 Points 交易 ID。reversed 保留原 ID、沖銷 ID、原因及操作者。Finance 不存 Points 餘額或交易副本。批准、獎勵、沖銷原子更新 Budget、Finance 意圖與 Points 來源帳本，拒絕或儲存失敗不部分提交。回執與意圖須符合查詢識別。沖銷前依對帳規則驗原發放交易識別、種類、點數及版本可遞增性，不符不得扣點或返還預算。授權、重送與證據依章程。

普通撥配與回收須核對原預算歸附／所有權世代及父子版本。本人歷史僅投影既有意圖，不複製帳本。原申請人失去來源資格後仍可撤回未執行意圖。

Checkout Review 沿用 Disbursement，以企業與全域唯一的場次雜湊識別，和客戶端 UUID 分離。固定受益人、來源世代及觀測區間。pending → rejected 保留未核定狀態，pending → executed 固定核定數量與交易，executed → reversed 保留原始核定值。重送須匹配決策者、數量與原版本，已結案不能重開。區間只提供觀測時間。[試算](../../src/contexts/operations/domain/resource-financial-disbursement.entity.ts)以整數計算完整段數乘每段點數，無設定時省略 estimate，未滿一段為 0，超出安全整數為 null。三者都不自動核准。

費率異動沿用 BudgetReceipt，記錄操作者、版本、時間、來源世代與費率，null 表示停用。重送不新增異動。簽退統計依相同庫預算世代跨頁統計 pending、executed、rejected、reversed，淨發點只加總 executed。

### 原幣核銷與來源

當前組織與來源資格皆有效？ （否）→ 停止處理；當前組織與來源資格皆有效？ （是）→ 操作；操作 （提交）→ 組織成員且具完整來源讀權；操作 （核准或拒絕）→ 同組織另一位直接 Owner；操作 （讀取）→ 申請人或有效 Owner。

個人草稿與申報進度歸 User，持續由本人查閱。正式申報須明確選擇目前具成員資格的費用承擔組織，沿用其獨立審核資格。Finance 固定原幣、金額、承擔方與收據版次後，在同一交易將草稿轉為正式案件。

群聊報帳是 Conversation 投影，Resource.Information 持有固定收據版次。結算、換匯、總帳、保存協議及更正流程待另案。

Finance 提供[核准費用彙總](#domain-financial-model-6)，依原幣分列查詢者目前仍可讀的核准案件。

### 擴展與生效條件

尚未核定的成本歸屬、幣別擴展、收據保存、核銷更正、實付證據與結算責任不從現有申請或核准推定。實付必須另有具名責任人及證據；團隊或庫讀權不授予財務明細資格。

### Points First 財務治理

Enterprise、Organization、Organization Repository 為預算承擔範圍；User 仍是 Points 唯一新持有主體。建立企業根預算明確啟用該企業新增發放的預算治理；沒有根預算的企業維持既有直接發放。預算不代表積分發行、貨幣或支付。直接扣除及原有非 Finance 交易沖銷仍按 Points 政策，不返還任何預算；不得以直接沖銷扣除交易來繞過發放限制（原扣除的精確反向更正不是獎勵發放）。

企業有效直接 Owner 管理根與組織撥配；組織有效直接 Owner 且具來源完整讀權者管理其 Repository 撥配。企業 Owner 可讀當前組織額度但不因此取得庫內財務明細權。現行歸附與 Repository 歸屬世代必須一致；封存不接受新支出或撥配。額度以歸附及所有權世代定位，新歸屬另建預算，舊額度保持歷史。原父層有效 Owner 可明確讀取及收回已凍結額度（組織離開或重新歸附後由原企業 Owner 處理歷史子層），只能返還未分配且未消耗的額度，不披露原庫內容。父層可分頁列出自己撥配的當前及歷史額度，含原世代與本層直接消耗；不推定整個企業的支出總額。已消耗與未結子層額度保留。封存時亦可回收未使用額度。

Repository 在籍組織成員且具來源完整讀權可提交本人 Points 請款，固定同庫 File Revision、數量與用途；待審不預留額度。本人可撤回，另一名有效組織 Owner 可拒絕，核准還須滿足當前 Points 發放資格與同庫證據、足夠預算；核准、預算消耗和發放共同提交。組織、儲存庫的預算型直接獎勵由有效組織 Owner 操作，企業根由企業 Owner 操作，皆須符合 Points 的成員及發放資格。新請款與獎勵必須在交易內比對操作者選定的歸附及所有權世代，包含首次執行及尚未成立的重試。獎勵不推定工資、履約或付款，理由必填。

Finance 僅保存財務意圖、預算消耗與原始交易引用。Finance 發放的完整沖銷由具原財務來源資格且有效企業 Owner 執行，需符合原始 Points 交易、現行世代及非負餘額；返還原預算消耗一次，不得返還其他扣除。失敗或拒絕不得留下部分異動。待審、已拒絕、已撤回、已執行、已沖銷明確區分。既有原幣、歷史積分與公開契約保留，不換算、不遷移。無週期、自動到期、預留、兌換、現金支付或 Project 重複預算。上述政策由明確建立根預算啟用；發布須通過當前候選的完整回歸門檻，不進行自動啟用或遷移。

#### 歷史與操作選擇

本人可分頁查看自己的財務意圖（包括已退出或移轉的來源），只回傳本人狀態、數量、用途、原始範圍、版次與交易識別，不回傳其他人的財務紀錄、其他操作者或收據內容。原申請人可依固定意圖與版本撤回自己的待審請款，不因離開來源而新增支付或積分異動；核准、發放及沖銷仍要求現行來源及 Points 資格，不允許歷史世代寫入帳本。本人可核對自己的歷史交易，不取得舊來源的內容或管理資格。

來源財務管理者可依已授權的現行範圍分頁選擇名冊成員；名冊不是發放資格，執行仍重驗 Points 授權。下層預算清單同時回傳父層版本；歷史額度回收依選定的原世代與最新版本提交。預算只在現行歸屬世代成立，普通撥配及收回必須匹配操作者選定的歸附與所有權世代。

<a id="domain-financial-model-13"></a>

### 簽退審核

Resource.Financial 在投遞時只為仍屬同一企業歸附及庫世代、未封存、有同世代庫預算且本人仍在籍並具庫完整讀權的簽退建立待審紀錄。無適用預算或資格時結束投遞，不追補。暫時性儲存失敗沿用事件重試。未核定數量以 null 表示，不預留、不視為工時、請款或給付。另一名現行組織直接 Owner 具完整讀權可駁回或核定正安全整數 Points。核准時重驗受益人、來源及 Points 發放資格，沿用原子扣抵、發放及完整沖銷。不自動給付。

#### 簽退費率

具完整庫讀權的現行組織直接 Owner 可在未封存的組織庫預算明確設定、修改或停用建議費率。每滿 N 分鐘建議 M 點，兩者皆為正安全整數，未滿一段的餘數捨去。無預設費率。只有費率設定寫入能改變政策，簽到者不能在活動請求指定費率或建議值。

Resource.Financial 首次建立待審案件時固定該交易所見的費率、費率版次與試算結果。延遲投遞適用建案時的政策，重送、調價與停用不重算已建案件。未設定、未滿一段或試算超出安全整數時，由獨立審核者人工核定或駁回。試算不預留預算、不代表工時或應得積分。正數建議亦須明確核准，可調整，保留原試算及實際核定數量。

#### 審核與查詢

組織直接 Owner 可在「批准並發點」或駁回操作選定組織，儲存庫留空即跨庫待審。逐庫檢查完整讀權、現行歸附及歸屬世代，排除本人送件與受益案件。操作時依原庫、案件與版本重新授權。儲存庫封存後，審核者仍可駁回待審案，不能核准發點。原申請人仍可撤回自己的待審請款。已執行的交易可依原沖銷條件完整沖銷，仍須同時具備原財務來源管理資格與有效企業 Owner 資格。重送不重複返還額度。

成員在 Activity 查看本人時段的審核進度。通知收件匣的最新結果及 Points 交易的來源連結共用本人財務紀錄。沒有案件時不推定待審或已駁回。即使持有交易收據，讀取原始時段仍須通過 Repository 現行授權。

<a id="domain-financial-points-scope"></a>

## Points

支援子域「企業非貨幣獎勵積分」。Organization 是授權發放來源，不持有帳本。

每個 Enterprise 有一個計畫。Enterprise 是唯一的新發行者，User 依企業與 UID 持有唯一餘額。

| 行為者                 | 允許操作                 | 範圍與限制                                                                       |
| ---------------------- | ------------------------ | -------------------------------------------------------------------------------- |
| 有效企業 Owner         | 建立計畫、授權或撤銷組織 | 僅限當前旗下組織                                                                 |
| 有效企業 Owner         | 發放、扣除、完整沖銷     | 限有效直屬或旗下組織在籍成員，可發放給本人                                       |
| 被授權組織的有效 Owner | 發放                     | 限本組織在籍成員，回執僅顯示本次異動。禁止扣除、沖銷、查他人統一餘額及跨組織交易 |

一般操作不推定雙人審批。已建立根預算的企業依下述 Finance 政策。

本人仍有 User 與既有帳戶即可查閱企業帳本，調動、離開組織或企業撤銷不影響。企業有效 Owner 可查歷史。非在籍者不可開戶或接受異動。組織退出企業即失委派，歸附世代變更後重入須重新授權。獨立組織不可發行。

Points 持有計畫、授權、餘額及交易。Account 提供當前名冊、企業歸附與世代；IAM 判定有效 Owner；透過技術中立 Unit of Work，在同一交易查權、重送與提交；Firestore 為目前 Adapter。Financial 內部區分預算、財務意圖與 Points 帳本；Achievement、Repository 事實保留來源。不提供現金價值、轉讓、兌換、到期、個人自主扣點、自動發放或跨企業合併；預算由 Finance 持有；兌換政策另案。

企業統一發行取代舊組織發行設計。[語言](#domain-financial-points-language) · [模型](#domain-financial-points-model) · [驗收](resource.invariants.md#domain-financial-points-ports) · [集合](../../src/contexts/collections.json)。

### Finance 協作

Finance 持有預算限制與財務意圖。Points 判定當前成員、委派、合法餘額與完整沖銷。未啟用企業及舊交易沿用原規則。

- 建立根預算後，新發放限具名 Finance 來源操作。共同提交使用同一 TransactionScope，非同步事件不可替代。
- Finance 交易以來源意圖 ID 關聯。直接入口不得建立該引用、繞過發放限制或沖銷該交易。

本人帳本可按需依 Finance 意圖、發行企業與原交易或沖銷交易識別查找簽退場次。由頁面串接 [Finance](resource.invariants.md#domain-financial-governance)，帳本不複製活動與審核資料。

## Points 責任與限制

### Domain modules

The module entry points and their distinct verification goals are listed under Select modules by verification goal.

- Reviewer → Program transactions: Query by enterprise program and UID
- Program transactions → Reviewer: Version order and balance after each transaction
- Reviewer → Member account: Read account in same program
- Member account → Reviewer: Current version and balance
- Note (reviewer): Verify same-version data; separate accounts across programs

Same UID has balances in E1 and E2 → Transaction source; Transaction source (Finance) → Return to original entry point; Transaction source (reversible direct E1 grant) → Full reversal; Full reversal (same actor and intent replay) → E1 offset only once; Full reversal → E2 unchanged.

- [ ] Verify account balances and transaction records by program, including operation and test paths.

## points / account · Points accounts

Direct references: [manage-points.ts](../../src/contexts/operations/application/resource-manage-points.command.ts), [operate-points.ts](../../src/contexts/operations/application/resource-operate-points.command.ts), [points-dependencies.ts](../../src/contexts/operations/ports/outbound/resource-points-dependencies.out-port.ts).

<a id="domain-financial-points-account-cases-1"></a>

Example: Grant 10 points each to A and B; reverse only A's 10, B retains original 10. Original transaction and reversal history both retained.

- [ ] Recalculate post-reversal balance from ledger, including operation and test paths.

## points / authorization · Points authorization

Direct references: [manage-points.ts](../../src/contexts/operations/application/resource-manage-points.command.ts), [operate-points.ts](../../src/contexts/operations/application/resource-operate-points.command.ts), [points-store.ts](../../src/contexts/operations/domain/resource-financial-points.repository.ts).

Verify operation eligibility across programs.

Organization leaves and rejoins original enterprise (reuse old delegation) → Different affiliation generation invalidates delegation; Organization leaves and rejoins original enterprise (delegate again) → Actor is effective Owner of this organization?; Actor is effective Owner of this organization? (No) → Cannot grant under this delegation; Actor is effective Owner of this organization? (Yes) → Grant only to current roster members of organization; cannot deduct or reverse.

- [ ] Verify operation eligibility across programs, including operation and test paths.

<a id="domain-financial-points-language"></a>

## Points 通用語言

| 名詞                | 定義                                                     |
| ------------------- | -------------------------------------------------------- |
| Issuer              | Enterprise，唯一新積分發行者                             |
| Points Program      | 每企業一個明示啟用的積分計畫                             |
| Authorization       | 企業對當前歸附世代的 Organization 授權發放，具版本及撤銷 |
| Source Organization | 一筆交易的發放來源；不擁有使用者餘額                     |
| Points Account      | 一個 Enterprise 與 User 的唯一餘額及帳本序號             |
| Points Transaction  | 不可變異動、操作者、來源及交易後餘額                     |
| Request ID          | 同一帳戶內異動意圖的重送識別；比對 Actor、來源與內容     |
| Version             | 帳戶單調遞增序號；授權版本獨立                           |

積分異動 （Grant）→ 正整數發放；積分異動 （Deduct）→ 企業 Owner 提交正整數扣除意圖，帳本負值；積分異動 （Reverse）→ 企業 Owner 以相反 Delta 完整補償，保留原交易。

<a id="domain-financial-points-model"></a>

## Points 模型

- PointsProgram：新計畫唯一鍵 enterpriseId；建立後不改名或刪除。
- 同一委派、隸屬版次與授權狀態的原樣重送沿用當前版本。改變狀態或更新隸屬版次須能安全遞增授權版本。
- PointsAuthorization：enterpriseId + organizationId，保存 enabled、affiliationVersion、version、changedBy/At。授權必須匹配 Account 現行歸附世代；撤銷與重新加入不復用舊授權。
- PointsAccount：enterpriseId + userId，查詢與首次異動共用[虛擬初值](../../src/contexts/operations/domain/resource-financial-points-account.aggregate.ts)，餘額及序號皆為零，查詢不建立帳戶。

交易前核對計畫發行者、帳戶持有人與委派雙方 → 帳戶、分頁交易和回執符合發行者及持有人？；帳戶、分頁交易和回執符合發行者及持有人？ （否）→ 停止披露或寫入，儲存鍵不足以取代事實；帳戶、分頁交易和回執符合發行者及持有人？ （單筆回執）→ 交易 ID 也相符？；交易 ID 也相符？ （否）→ 停止披露或寫入，儲存鍵不足以取代事實；交易 ID 也相符？ （是）→ 通過來源核對。

- PointsTransaction：不可變 ID、enterpriseId、userId、actorId、可選 sourceOrganizationId、類型、delta、原因、balanceAfter、序號、時間、可選 reversalOf。發放來源不建立第二個餘額。

- 操作 （發放或扣除）→ 以帳戶及 UUID 去重，比對 Actor、來源、操作、金額與原因；操作 （完整沖銷）→ 以原交易 ID 去重，限同帳戶的正數發放或負數扣除，沖銷交易本身不可再沖銷；以帳戶及 UUID 去重，比對 Actor、來源、操作、金額與原因 （新異動）→ 異動非零、餘額非負且數值皆為安全整數？。
- 以原交易 ID 去重，限同帳戶的正數發放或負數扣除，沖銷交易本身不可再沖銷 （新異動）→ 異動非零、餘額非負且數值皆為安全整數？；異動非零、餘額非負且數值皆為安全整數？ （否）→ 拒絕異動，保留餘額與序號；異動非零、餘額非負且數值皆為安全整數？ （是）→ 原子提交不可變交易與餘額，帳戶序號加一。

- 查詢提示、異動前置檢查與寫入共用[異動資格](../../src/contexts/operations/domain/resource-financial-points-authorization.policy.ts)。委派組織只有向本組織成員發放之權；他人帳戶讀取隱去餘額及交易，異動回執隱去序號及餘額。企業 Owner 管理全企業帳本；本人可查既有歷史。
- 企業是唯一發行者。組織僅能依有效委派發放。持有人離開後仍可查閱自己的既有企業帳戶。
- 每頁 50 筆，按帳戶序號倒序；不新增 Redis、事件匯流排或另一份餘額。

### Firestore Adapter 與擴充邊界

業務帳本與資料庫解耦；目前使用雜湊帳戶鍵分散不同企業／使用者的寫入，單帳戶仍需序列化。計畫及授權不隨每筆異動更新；授權仍在同一交易讀取。發放來源明確時只需當前來源名冊，移除不參與判定的操作者全域名冊查詢；同一嘗試重用同 UID 的名冊讀取。交易保持 append-only、強一致 Materialized Balance 及以序號倒序 Cursor Pagination。

現有複合索引 `accountId ASC + version DESC` 與錢包探索 `userId` 單欄索引保留；交易 `occurredAt`、`version`、`balanceAfter`、`reason` 與帳戶 `balance`、`version` 豁免不必要的單欄索引，減少 fanout 與順序索引熱點。索引變更須在核准部署後才影響正式環境。不同帳戶寫入互不共用餘額文件，但可能共享授權／計畫讀取；同帳戶競爭不可用最終一致餘額或非原子分片迴避。正式環境尚須以分離的單帳戶／多帳戶流量量測吞吐、P95/P99、重試及 ABORTED 率，再決定擴充。

### Finance 協作

具名 Finance 發放及沖銷保留 financeIntentId；原帳戶序號與不可變交易不變。新發放前讀來源根預算，已啟用時只接受具名共同交易；既有直接發放精確重送仍可回原回執。直接沖銷不得針對含 Finance 意圖的交易。

## points / program · Points programs

Direct references: [manage-points.ts](../../src/contexts/operations/application/resource-manage-points.command.ts), [points-store.ts](../../src/contexts/operations/domain/resource-financial-points.repository.ts), [read-points.ts](../../src/contexts/operations/application/resource-read-points.query.ts).

One new issuance program per enterprise (same enterprise and UID) → Shared balance; One new issuance program per enterprise (same person belongs to two enterprises) → Separate accounts

Enterprise program and UID jointly define balance.

ENTERPRISE 1 to 0..1 PROGRAM : issues; PROGRAM 1 to 0..n ACCOUNT : scopes; USER 1 to 0..n ACCOUNT : holds.

- [ ] Verify applicability scope of different programs, including operation and test paths.

## points / transaction · Points transactions

After checking current operation eligibility, target member, and issuance program, `changePoints` distinguishes replay from new changes by transaction ID. The [transaction model](../../src/contexts/operations/domain/resource-financial-points-transaction.entity.ts)'s pointsReceiptIdentity determines deduplication within an account; persistence Adapters only encode account and that identity into the existing document key.

- Existing transaction? (Yes) → ID, issuer, holder, and intent match?; ID, issuer, holder, and intent match? (No) → conflict; ID, issuer, holder, and intent match? (Yes) → Reuse original transaction.
- Existing transaction? (No) → Required financial intent ID missing?; Required financial intent ID missing? (Yes) → forbidden; Required financial intent ID missing? (No) → Account and transaction decisions pass?
- Account and transaction decisions pass? (No) → conflict; Account and transaction decisions pass? (Yes) → Atomically append transaction and update balance; Atomically append transaction and update balance → Manager or holder?
- Reuse original transaction → Manager or holder?; Manager or holder? (Yes) → Return transaction; Manager or holder? (No) → Return delegation receipt only.

New grants subject to budget control require financial intent ID. Delegation receipts contain only transaction ID, points changed, source organization, and time. Reversals read original transaction separately; see [Points model](#domain-financial-points-model) for calculation and deduplication.

verify deduplication identity, original transaction, account, and balance. Integration tests independently encode and verify existing grant and reversal document keys.

Multiple reversals of the same direct grant deduplicate by original transaction ID. First eligible reversal creates only one opposite transaction, checking reversalOf and balance. Exact replay by same actor does not deduct points again; changed actor or intent is not successful replay.

<a id="domain-human-model"></a>

## Human · 人力容量

人力配置要有可配置對象、期間、容量單位、競爭需求、承諾與釋放依據。目前沒有獨立容量寫入。保留分類，待可用量與超額配置反例成立才建立模型。

[Workforce](workforce.model.md#model) 保管參與、休息及更正。人員存在、名冊資格、排班或簽到均不能自行建立資源承諾。

<a id="domain-information-file-cases"></a>

## File domain contract

- File belongs to Resource.Information within one Repository, responsible for original content, revisions, sources, and evidence location. Updating content adds an immutable revision, retaining identity of old revisions.

Same revision may be referenced by multiple documents and Issues → Fixed fileId and revisionId; Fixed fileId and revisionId → Record page or paragraph when needed; Fixed fileId and revisionId → Adding new revision preserves original reference.

- On creating references, verify reference owner and File are in the same Repository and check reference-side write access and evidence revision read access. Display and projections use source permissions. Preserve historical evidence and grant access separately.
- Reject hard deletion of revisions subject to retention obligations or still serving as valid evidence. Verification covers old references remaining traceable after updates and references no longer disclosing originals after revocation.

### Writes and queries

- Original file bytes are stored in Cloud Storage for Firebase; Firestore stores Repository, File, Revision, filename, size, and object location. Publish revision only after original file write succeeds; reverify source Repository read permission for download.

- File publication checks the [current Repository write role](../../src/contexts/collaboration/domain/repository-grants.policy.ts) before staging and inside the transaction. An active Repository permits new writes. Archive permits only an authorized exact replay. Knowledge changes use the separate Owner decision. Inputs and boundaries follow [write contract](../../src/contexts/operations/application/resource-write-file.command.ts) and [query contract](../../src/contexts/operations/application/resource-read-files.query.ts).

Issue details evidence selection, fixed revisions, and removal follow [reference contract](../../src/contexts/collaboration/application/repository-manage-issue-evidence.command.ts).

Direct references: [commands/file/write-file.ts](../../src/contexts/operations/application/resource-write-file.command.ts), [read-files.ts](../../src/contexts/operations/ports/outbound/resource-read-files.out-port.ts), [ports/out/file/write-file.ts](../../src/contexts/operations/ports/outbound/resource-write-file.out-port.ts).

A published File starts at version 1. Its head can advance while a reference still names the original file and revision. A revision request names an existing file and a positive expected version with a representable successor. Two contenders against one head can produce at most one new version.

A request key is scoped to the Repository and actor across all files. Resolve that receipt before checking the head. The original edition, filename, digest and creation title or revision target must agree. A replay returns the stored path internally. The caller receives only the identifiers and version. A different file using that key conflicts even when both files have the same title, bytes and version. [Recovery and retention](resource.invariants.md#ports-8)

<a id="domain-information-knowledge-entry-design"></a>

## 知識條目與證據

[條目模型](../../src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts) 以原所有者、儲存庫及條目 ID 界定身分。草稿從版本 1 開始，只有同為草稿且標題、主張、檔案與修訂完全一致才可重送。

驗證、發布、撤回依序各前進一版。版本過期、無法遞增、跳步或識別不符皆拒絕。驗證與發布各留操作者。讀取須有當前儲存庫讀權及有效固定證據。管理者可另讀草稿與已驗證項目，撤回後一律不揭露。

<a id="domain-information-knowledge-entry-cases"></a>

## Resource.Information / knowledge-entry · Knowledge entries

Direct references: [manage-knowledge-entry.ts](../../src/contexts/operations/application/resource-manage-knowledge-entry.command.ts), [knowledge-entry-store.ts](../../src/contexts/operations/ports/outbound/resource-knowledge-entry-store.out-port.ts).

Draft (skip verification and publish directly) → Reject; Draft (valid fixed evidence in same Repository) → Verified; Verified (publish) → Public result does not disclose internal decisions; Public result does not disclose internal decisions (withdrawal or invalid evidence) → Ordinary readers cannot obtain protected content.

checks evidence read counts and results for managers and ordinary readers across four states.

<a id="domain-information-model"></a>

## Information · 資訊領域模型

資訊資源是作業可引用或產出的文件、資料與證據。Resource.Information 是資訊資源模型、規則及具名用例的唯一實作位置，並持有檔案、版次與知識條目的原集合；引用記錄作業與來源事實的關係，來源資格與交易重驗不變。

| 領域概念 | 業務事實                                                                                           |
| -------- | -------------------------------------------------------------------------------------------------- |
| 來源內容 | Resource.Information 維護原檔及知識；Channel 維護群聊與確認，Repository 維護公告、作業及協作證據。 |
| 固定版次 | 來源可識別的特定版本。作業若引用指定版次，來源後續更新不會改寫原引用。                             |
| 作業引用 | Repository 保存的來源識別及適用版次，例如維修工項引用一版手冊，或審核引用簽到紀錄。                |

查閱須依目前來源資格判定。作業引用本身不授予讀權；撤權或撤回後，仍應依來源契約限制披露。讀取、附上引用與提交產出是不同的作業意圖。

### 固定引用判定

[固定引用](../../src/contexts/operations/domain/resource-information-asset.vo.ts) 以 fileId、revisionId 指向不可變版次。呼叫端另驗作業端資格與保存用途；Issue 證據由 Repository 保存，Expense 與 Knowledge 持有自己的關聯。內容與權限留在來源。

每次使用時，呼叫端在已授權交易內以[唯一版本查核](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts)核對庫、資產與版次識別。缺少識別、跨來源或作用域、資產不符及撤權均拒絕；相符但空白或非字串的歷史識別亦不得成為證據。來源發布新版後，舊引用仍指向原版。歸屬世代由交易中的 Repository 授權快照核對。版次識別採 revisionId，顯示版號 version 不作引用鍵。發布重送則依庫及主體的請求鍵讀收據，不以檔案識別篩除不符的收據。

舊 SourceVersion、WorkReference、pinReference、confirmedReference 與 resolveReference 只在 Issue 查核內建立再丟棄的中間模型，另有測試直接使用，並未成為其它來源的業務契約。現有來源固定為 Information 的 fileRevisions、作用域為已授權 Repository、用途為 Issue 的 link/unlink；保留 RES-REF-01 對真實資料路徑的辨識、來源、授權與只寫入引用識別的驗證，不再為尚未存在的任意來源或用途建立模型。

### 資訊引用與產出

資訊通常可重複使用。每次引用仍需區分來源是否可信、版次是否適用、內容是否仍有效，以及使用者能否讀取。證據（Evidence）以來源識別、固定版次與作業產出的關聯追溯。

以下為候選流程，各來源自行決定驗證、發布、保存期限與撤回政策。

蒐集或匯入 → 分類、標籤與索引 → 驗證正確性與完整性；驗證正確性與完整性 → 發布並識別版次；發布並識別版次 → 搜尋與查詢 （來源授權讀取）→ 作業引用；作業引用 → 提交文件、報告或紀錄 → 驗證正確性與完整性；發布並識別版次 → 封存或撤回。

### 模型、用例與來源交易

| 語意                                   | 權威純模型                                                                                                       | 來源責任                                                               |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 檔案、固定版次、寫入正規化、重送及摘要 | [file.ts](../../src/contexts/operations/domain/resource-information-file.aggregate.ts)                           | Resource.Information 保存原檔與修訂、發布交易                          |
| 固定引用識別                           | [asset.ts](../../src/contexts/operations/domain/resource-information-asset.vo.ts)                                | Resource.Information 提供當前檔案來源事實，Repository 保留工作證據關聯 |
| 擷取來源選取及固定檔案／版次雙欄位去重 | [extraction-sources.ts](../../src/contexts/operations/domain/resource-information-extraction-sources.service.ts) | Resource.Information 具名擷取用例核對來源資格                          |
| 知識草稿、驗證、發布、撤回             | [knowledge-entry.ts](../../src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts)     | Resource.Information 檢查當前治理資格、證據及歸屬世代，提交變更        |

沿用 [Information 檔案與知識契約](resource.invariants.md#ports)；原檔、集合名稱、Operation ID、固定引用識別欄位及授權語意維持相容；集合所有權已移交 Resource。驗證、發布和撤回是不同合法轉移；不能因為已有固定引用就授予讀權。

### 從檔案衍生工項

原 Content Operation 與 Repository 畫面依序提供 Files、Documents，庫首頁仍為 Documents。Files 保存上傳檔案與獨立版次。清單勾選最新版，歷史可選舊版。限當前分支與頁面，同庫 1–3 個 PDF 固定版次，不重複同檔同版，不改來源。換來源清除預覽。

具寫入資格者明確啟動。只取原文工項、單位與數量，缺值留空，不推測或合併同名項。

- 驗證全部來源 → 按勾選順序逐份送 OpenAI；按勾選順序逐份送 OpenAI （失敗）→ 不自動重試或提交；按勾選順序逐份送 OpenAI （成功）→ 可修改、刪減預覽。
- 可修改、刪減預覽 （確認）→ 所選分支已更新？；所選分支已更新？ （是）→ 拒絕覆蓋；所選分支已更新？ （否）→ 既有 Push 建立一份新區塊文件。

每組始於固定檔案 ResourceRef，每個工項一個文字區塊。重跑不改已寫入文件。無背景排程、Actions 或新增業務物件。

確認後可在 Documents 編輯工項，連結或解除同庫 Issue。工項只以區塊 ID 識別，不依名稱、數量、順序或價格。Repository 隨分支提交保存引用，見[工項與 Issue 追溯](repository.model.md#model-21)。辨識不建立 Issue 或代替確認。

<a id="domain-information-model-5"></a>

### 知識條目

Resource.Information 的 [knowledge-entry](#domain-information-model-6) 模組管理有固定證據的知識主張。來源 Repository 的個人本人或組織直接 Owner 可撰寫、明示驗證、發布及撤回。[揭露政策](../../src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts)限制草稿與已驗證但未發布的條目僅 Owner 可讀。[用例](../../src/contexts/operations/application/resource-manage-knowledge-entry.command.ts)在同一交易核對來源資格與歸屬世代，通過狀態判定後才讀固定證據。發布後仍須具備來源完整讀權，且同庫的固定檔案版次有效。撤回或證據失效後停止披露。

檔案、群聊摘要、Wiki 修訂和 AI 建議各自保留原有生命週期，均不能代替驗證決定。擴展主張類型、審閱職務、受眾、驗證效期、分類、更正、留存或發布通知，須先核定具名用例。[操作契約](resource.invariants.md#ports-9) · [候選設計](#domain-information-knowledge-entry-design)

<a id="domain-information-model-6"></a>

### knowledge-entry

[KnowledgeEntry](../../src/contexts/operations/domain/resource-information-knowledge-entry.aggregate.ts) 由 Owner、Repository 和條目 ID 定位，綁定來源歸屬世代。草稿固定主張、同庫 File ID 及 Revision ID。重送相同草稿取得原條目，不能以相同識別置換內容或證據。

草稿 → 已驗證 → 已發布 → 已撤回。每一步要求當前版次，驗證與發布分別記錄決策者。來源封存後禁止變更。即使固定證據失效，仍可撤回未封存來源的已發布條目。重新取得同一儲存庫不會恢復舊世代條目。

File 模組持有原檔和不可變版次。條目只持有引用與策展決定，引用不授予讀權。

### Knowledge entries

- **MUST** Verify required revisions/sources at publication and read; withdrawal/invalidation stops disclosure. Apply [knowledge eligibility](#domain-information-model-5) independently of file retention.
- **MUST NOT** Treat summaries, model confidence, Wiki edits or announcement confirmation as knowledge verification, or replace source permissions with global categories/indexes.
- **SHOULD** Verify fixed-evidence curation/publication within one scope first.
- **MAY** Provide minimal publication events with actual consumers and safe invalidation delivery.

<a id="domain-intangible-model"></a>

## Intangible · AI 群組助理

無形資源在此指受授權與額度限制的 AI 處理能力。現有用例是管理組織儲存庫的 LINE 群組助理。

- [Conversation](channel.model.md#domain-conversation-cases) 持有收集政策、訊息證據、問答及候選。Channel 同時持有推論額度。向量索引由持久化 Adapter 管理。授權期滿或綁定版本不符時停止使用。
- 已確認事項與日期保留來源版本。摘要依訂閱與目前資格派送。
- Repository 提供未封存的組織儲存庫與管理資格，Channel 提供現行群組綁定。Information 提供固定檔案版次。採納結果由目的用例裁決。

沿用原有操作識別、Firestore 路徑、交易與 LINE 投遞。模型呼叫在交易外執行，寫回前重新驗證來源。詳見[來源協作規則](repository.model.md#scope-44)。

<a id="domain-physical-model"></a>

## Physical · 實體領域模型

<a id="domain-physical-model-1"></a>

### 物品與異動（候選）

候選 Item 保存名稱、單位、追蹤方式、作用域、狀態、版本及各位置和保管人的持有量。分類、規格、外部編號與期限可省略。入庫時只需提供名稱、數量、單位和追蹤方式，無指定位置或保管人時使用空的持有位置。作用域由可信端提供，移交不改變所有權。

| 追蹤方式   | 入庫與清冊                                                                     |
| ---------- | ------------------------------------------------------------------------------ |
| individual | 每件一個系統 ID，數量固定為 1。每批 1 至 100 件，多件不得共用同一外部編號      |
| quantity   | 每次入庫建立一批，總量為各持有位置的正整數餘額之和。零餘額移除，空批次保留歷史 |

候選異動紀錄按物品版本追加，保留操作者、請求識別、時間、操作參數與選填作業識別。逐件入庫時每筆紀錄只記該件數量，原批次意圖留在收據。異動與歷史讀取共用動作集合，未識別動作不得當作移交。第一版採整數單位。期限僅作紀錄。追蹤方式只允許 individual、quantity；生命週期只允許 active、disabled、retired；正式接線時由 Resource 純模型唯一判定。

| 操作                    | 成立條件及結果                                                       |
| ----------------------- | -------------------------------------------------------------------- |
| receive                 | 批次建檔，逐件或逐批記錄入庫                                         |
| issue、return           | 無保管人與具名保管人之間領用或歸還                                   |
| transfer                | 保管人間移交或庫位間移動。與領用、歸還一樣，來源餘額須足夠，總量守恆 |
| consume、adjust         | 僅數量型可耗用或盤點。盤點數是指定位置的實際餘額，允許歸零           |
| disable、enable、retire | 停用後只可啟用或報廢。報廢為終態，保留最後持有快照，不能繼續使用     |

[候選交易與驗收](resource.invariants.md#ports-3)要求比對完整意圖且忽略欄位順序。未接線的清冊實作已移除，保留語意及資料保管責任，待實際需求出現再建立寫入端。

### 共用設備候選用例

設備可用性及預約結果由設備來源判定。

| 領域概念 | 業務事實                                                   |
| -------- | ---------------------------------------------------------- |
| 設備     | 具有穩定識別的可配置實體，受明確治理作用域管理。           |
| 可用時段 | 設備可接受配置的時間範圍，由來源判定。                     |
| 預約     | 設備來源對一項作業與指定時段作出的使用承諾，保有獨立識別。 |

Repository 為作業提出預約並關聯來源結果。同設備的排他預約競爭重疊時段時，最多一筆成立；衝突判斷與預約寫入使用同一一致性邊界。預約與領用的聯動、場地配置待確認。參見[流程](#model-3)及[候選驗收](resource.invariants.md#ports)。

### 排他預約判定

[proposeReservation](../../src/contexts/operations/domain/resource-physical-reservation.entity.ts) 接受來源提供的單一設備快照、作業意圖及當前預約資格。時間以 Unix 毫秒表示。來源須在同一交易讀取完整相關承諾與重送紀錄，重新判定後才能保存預約。

| 判定順序                 | 結果                                                     |
| ------------------------ | -------------------------------------------------------- |
| 無資格、作用域或設備不符 | forbidden                                                |
| 空識別或無效區間         | invalid                                                  |
| 同設備與本人重送相同請求 | 同作業與時段回傳 replay 及原預約 ID，意圖改變則 conflict |
| 超出可用時段             | unavailable                                              |
| 與既有承諾重疊           | conflict                                                 |
| 僅端點相接               | pending-policy，等待端點政策                             |
| 其餘可用時段             | proposed，尚未成立                                       |

涵蓋單一快照。並行提交與對帳仍待[來源接線](resource.invariants.md#ports-4)。

### 實體類型與候選生命週期

| 類型            | 容量與使用限制                                 |
| --------------- | ---------------------------------------------- |
| Asset 資產      | 設備、車輛、工具可重複使用，需追蹤狀態與保管人 |
| Consumable 耗材 | 原料、耗材按數量管理，耗用後庫存減少           |
| Space 空間      | 場地、會議室、倉庫受時段與承載容量限制         |

下圖表示候選生命週期。清冊候選規則見[物品與異動](#domain-physical-model-1)。

- 採購或租賃 → 登記、分類與盤點；登記、分類與盤點 → 可用資源；可用資源 （設備）→ 預約與調度 → 領用或移交 → 歸還。
- 歸還 → 可用資源；歸還 → 保養、維修與檢驗；保養、維修與檢驗 → 可用資源。
- 保養、維修與檢驗 → 報廢或除役；可用資源 （耗材）→ 領用 → 耗用與扣庫；可用資源 （空間）→ 按容量與時段配置。

預約取消、保管責任移轉及使用率與閒置率的計算方式待確認。
