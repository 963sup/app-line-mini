# 出勤與工時 · 領域模型

持有簽到簽退、移動配對、班表、假別及更正。出勤觀察不會自動成為核定工時或應付款。

[模組清冊](README.md) · [領域模型](workforce.model.md) · [不變量](workforce.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

Workforce 持有工作日曆、班表、出勤場次、休息與移動、請假與補卡、工時政策及加班審核。Organization 提供成員資格和治理權。Repository 提供場域、位置、權限與所有權世代，刪除前仍檢查歷史紀錄。既有 repository.activity 與 resource.human 操作識別、場次與收據路徑保留。

[組裝入口](../../src/bootstrap/operations/workforce/workforce-time.server.ts) 在授權成功後才為未排班日期查詢日曆預設版次。外部下載在可重試的交易之外執行。無法取得有效預設版次時仍可手動指定已保存的版本。既有班表固定使用發布時選定的版本。

出勤、移動及成對觀察、班表、假別與更正。人力指派不構成出勤，觀察期間不自動變為核定工時。

<a id="language"></a>

## 業務用語

Attendance、Movement、Scheduling、Leave、Review、Working Time

<a id="model"></a>

## 模型與生命週期

以使用者維護全域有效場次。結束移動須同時核對兩端、世代與旅程。保留原觀察，申請人不得自行核准。區間採半開毫秒，未結束不計長度。

驗證情境包括過期世代、跨庫雙簽、重複請假、逆序時間、審核失敗後不得部分成立。

### Minimal Human Model

This section corresponds to [Human Operations](resource.invariants.md#ports-5). See [Current Operations](resource.model.md#cases-4) for existing check-in and check-out. Participation and Leave cannot establish wages, approved hours or a schedule.

| Behavior                               | Inputs and Preconditions                                      | After Success                                                                                          | Rejection Scenarios                                                              |
| -------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Check-out with destination, StartBreak | Self, operation, interval kind, trusted operation time        | Record start time                                                                                      | Time moving backwards, same-kind interval unfinished                             |
| Arrival check-in, EndBreak             | Self, same operation, started same-kind interval              | Preserve start/end times; may start again                                                              | Not started, mismatched kind, already ended                                      |
| CorrectParticipation                   | Self, correction start/end, reason, optional original session | Preserve original observation and correction evidence; standalone correction if entire session missing | Reversed interval, future time, blank reason, impersonation of another's session |
| RequestLeave                           | Self, start and end times                                     | Create pending application                                                                             | Empty interval, reversed interval, invalid time                                  |
| ApproveLeave, RejectLeave              | Authorized reviewer, pending identifier                       | Store decision maker and time                                                                          | Unauthorized, repeated disposition                                               |
| CancelLeave                            | Applicant and pending identifier                              | Preserve cancellation fact                                                                             | Not applicant or already closed                                                  |

- **MUST** execute using source-confirmed self and scope. Trusted side verifies identifiers and times, using Unix milliseconds.
- **MUST** retain original check-in and check-out evidence. Corrections do not fabricate real-time location, republish original events, or automatically rewrite financial outcomes.
- **MUST NOT** treat leave as check-out or infer completed shift reassignment from approval.
- **MUST** preserve original state on rejection. In production wiring, operations, immutable facts, and retry receipts must commit together.

#### First-version Operation Policies

- **MUST** pair movement and breaks separately, allowing overlaps and interleaved ends. Check-out is not blocked by unfinished intervals and does not fill missing end times. Intervals belong to the person and operation and can be used without a check-in session.
- **MUST** have applicants submit their own attendance correction and leave in organization repositories. Only another person currently eligible to manage may approve or reject. Applicants may withdraw only their own pending applications.
- **MUST** retain applicant, content, decision maker, and time for closed applications. Approved attendance correction appears as an independent correction record; unapproved applications do not count as valid corrections.
- **MUST** allow detail reads only by the person and current organization repository managers. Isolate by current Owner generation after transfer; archival prevents new mutations.

<a id="domain-attendance-model"></a>

## Human · 人力領域模型

人力資源是特定作業可配置的人員能力與時段。人員使用既有 Account 身分；名冊歸 [Account](iam.model.md#scope)，當前操作資格由 [IAM](iam.model.md#scope)判定。

| 領域概念                            | 業務事實                                                                                                        |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 人力需求                            | 作業需要的角色或能力、時段與人數。需求由 Repository 作業提出。                                                  |
| 人員能力 Competency                 | 技能、專長與證照用於匹配需求，與操作授權分開判定。                                                              |
| 可用性 Availability 與產能 Capacity | 時段、休假與既有負載影響可投入人時。最大負載、剩餘產能及衝突處理待定。                                          |
| 人力配置 Allocation                 | 具名人員對特定作業與時段的配置承諾。配置及可用時段的權威來源待排班用例確認。                                    |
| 作業參與                            | 人員本人對作業發起簽到或簽退，接受後由 [Repository Activity](repository.model.md#domain-activity-cases-3)記錄。 |

候選排程（Scheduling）依需求匹配能力、核對可用時段，再指派、改派或解除配置。這些步驟不構成現行簽到前提。配置與實際參與各自有識別與證據。工時計算與核定（Timekeeping）、負載與利用率分析（Utilization）、跨作業時段衝突及請假對配置的影響待政策裁決。

### 個人班表

[排班模型](../../src/contexts/operations/domain/workforce-scheduling-schedule.aggregate.ts)接受單一人員及班表版本的明列日期，並綁定日曆識別與版本。[排班查詢](../../src/contexts/operations/application/workforce-schedule.query.ts)只讀班表指定的台灣日曆快照。快照缺失、時區或版本不符、排班無效或仍待補假時，發布回傳 invalid，工時評估回傳 incomplete，均不改用最新版。人員資格、證據真偽及適用假日由來源確認。

- 工作日須有一段以上正長度班段，採 Unix 毫秒左閉右開，允許相接，拒絕重疊。日期以快照時區為準，班段可結束於隔日零時。跨日班由來源先按當地日界分段。
- 休息日和例假保留不同性質，均不得預排正常班段。不從星期幾推算日別。未列日期不補成休假。日期重複、超出日曆範圍或班段無效時整份回傳 invalid。
- 適用國定假日須列出同日 public-holiday 事件及 basisId。Google 事件本身不改班。原工作日遇適用假日保留原班段，當日應工作時數歸零。
- 原工作日調移使用 transfer，恢復原班段。原休息日或例假遇假日則列入 pendingSubstitutions，使用 substitute 指定補假後仍保留原日別。兩者都要有符合本人身分的 agreementId 約定參照，且目標須是另一個明列、沒有適用假日、尚未承接其他假日的工作日。每個來源日只接受一項已確認的放假事實，衝突由來源釐清。[勞動部說明](https://www.mol.gov.tw/1607/28690/2282/2284/2292/7239/)
- 結果按當地日期排列，保留原日別、原班段、假日來源與有效應工作區間。應工作毫秒不等於實際工時，未判定週期限制、加班或工資。待補假清單未清空時不代表安排已完成。

<a id="domain-attendance-model-2"></a>

### 參與配對

Repository 先確認當前 Owner 與讀權。Human 限個人庫本人或組織庫現行成員參與。Human 依組織成員與 Owner 資格判定可查閱的範圍。

每位全域 User 跨 Owner、Repository 最多一筆可配對簽到。相對於本次作業，[配對政策](../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts)只需要以下狀態。

| 交易中解析的狀態   | 簽到 | 簽退             |
| ------------------ | ---- | ---------------- |
| 無有效配對         | 接受 | 衝突             |
| 本作業有有效配對   | 衝突 | 僅可結束當次配對 |
| 其他作業有有效配對 | 衝突 | 衝突             |

指定場次必須相符。請求早於簽到即拒絕，簽退時間取伺服器時間與簽到時間的較大值。
Human 根據 Activity 提供的授權結果、歸屬世代及場次檢查指標。來源失效可替換，指標損壞或簽到時間非有效非負 Date 毫秒整數則拒絕；快捷查詢、作用域查詢及寫入共用此判定。配對結果不推定在場、可排班或已核定工時。

[圍籬](../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts)依距離與精度判定定位證據。[重送](../../src/contexts/operations/domain/workforce-attendance-check-in-receipt.vo.ts)比對意圖指紋與世代，舊收據沿用動作和指定場次。Repository 負責查權、取得證據及原子提交[活動事實](repository.model.md#domain-activity-cases-3)。

<a id="domain-attendance-model-3"></a>

### 參與及請假

[Participation](../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts) 保留實際觀測、獨立的移動與休息區間、補卡提案。[Leave](../../src/contexts/operations/domain/workforce-leave.aggregate.ts) 處理請假。[區間配對](../../src/contexts/operations/domain/workforce-participation-interval.aggregate.ts)獨立於簽到指標，使用同一來源判定投影新休息、結束休息與同趟旅程取消；移動與休息由區間轉移產生 open 或 closed，補卡與請假由來源建立 pending。損壞的起始或申請時間不得轉成已結束或已決定。兩種申請共用[審核條件](resource.model.md#cases)，終態不可重複決定。

| 待審操作               | 成立後    |
| ---------------------- | --------- |
| 管理者核准其他人的申請 | approved  |
| 管理者拒絕其他人的申請 | rejected  |
| 本人撤回               | cancelled |

### 簽退工時候選

組織現任成員開啟本人已簽退的組織庫單一場次時，`repository.activity.list` 在授權快照內附加 `workingTime`。一般清單、管理者查閱他人、未簽退及舊所有權世代不附加摘要。簽退交易、事件、Finance 點數估值及核准流程均不改變。摘要按目前可見更正重算，截止點固定為原簽退時刻。畫面顯示台北當地日累計，毫秒運算後才截為整分鐘。

組織 Owner 在組織設定的一般頁面管理成員班表、正常工時上限與休息政策。[組織管理用例](../../src/contexts/operations/application/workforce-organization-time.command.ts) 以現行組織名冊核對操作者及成員。個人儲存庫只保留打卡與本人出勤查詢，不讀政策、不參與組織累計。班表及政策以組織與成員為界。不同組織的同一人各自累計。

[週期契約](../../src/contexts/operations/contracts/workforce-working-time.schema.ts) 儲存在 `humanParticipation/{scope}/workforceMembers/{member}/periods/{firstDate}`。scope 和 member 分別以 stableTupleKey 計算 ['organization', organizationId] 和 [subject]。首日是台北日期，採連續且不重疊的日期集合。首次發布須明列休息政策、上限及可驗證的台灣日曆版本。日曆快取沒有最新版本時，可輸入已封存的版本識別。既有單庫政策保留原處且不自動套用，組織 Owner 須確認後另行發布。每次變更比對原版本，在同一交易保留版本歷史。

台北當日結束後，Owner 可對其他現任成員的正數加班候選做整日核准或拒絕。組織、成員、日期、正常與候選時數、週期累計和來源版本綁定決策識別。送出時重算並檢查識別。相同決定重送不重寫，相反決定拒絕。重新排班或更正使識別變動時保留舊決定，新的候選另行審核。決定不會觸發薪資、點數或補休。

| 欄位                        | 意義                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| plan                        | 既有 Schedule，含本人、班表版本、台灣日曆版本、連續日期與已確認假日。跨午夜班次按當地日分段 |
| policyVersion               | 排班來源給定的政策版本                                                                      |
| attendanceRule              | closed-sessions 明確指定已關閉場次作為試算依據                                              |
| breakRule                   | deduct-closed 只扣重疊的已結束休息，paid 不扣                                               |
| dailyLimitMs、periodLimitMs | 非負整數毫秒，週期從第一個明列日期開始。門檻由來源設定                                      |

[本人查詢](../../src/contexts/operations/application/workforce-working-time.query.ts) 先套用已核准補卡，指定原場次時替換，未指定時加入。移動、請假及未排班空檔不自動扣除。從週期首日起彙總該組織目前擁有的儲存庫，含封存庫。逐庫比對所有權世代，排除移轉前的觀測。跨庫只傳回合計，無須授予其他庫的原始紀錄或定位讀權。跨期於新週期歸零，只呈現本次場次涵蓋的日期。缺少班表回傳 missing-plan，日期重疊、日曆缺失、待補假、重複核准替換或未結束的應扣休息回傳 incomplete。兩種狀態均只顯示本次經過時間。讀取上限為每組織 500 個儲存庫、每成員 100 份週期，每庫每人 5000 筆場次及 5000 筆人力紀錄，超出上限拒絕不完整查詢。

[每日分類](../../src/contexts/operations/domain/workforce-working-time-assessment.service.ts) 合併出勤、扣除指定休息，再依時間先後消耗每日和週期額度。兩個額度內且落在有效班段的部分歸正常工時，其餘列一次加班候選。休息日、例假與適用假日保留日別。此政策只供試算，未裁定法定加班、薪資或補休。

### 時段運算

[時段](../../src/contexts/operations/domain/workforce-working-time-time-interval.vo.ts)以非負、可由 Date 表示的 Unix 整數毫秒為單位，採左閉右開區間。觀測可在同一毫秒結束，時長為零。請假與補卡仍須有正時長。未結束、逆序或無效的時段不產生時長，集合遇到無效時段或切點時整批回傳 invalid。

呼叫端先限定同一人及計算範圍，再交給 partitionIntervals 求聯集、交集或差集。交集非空表示確有重疊。每毫秒只計一次，重送不增加時長。結果依時間排序，相接部分合併，唯指定切點保留分段。例如台北 2026-12-25 午夜對應 2026-12-24T16:00:00Z，呼叫端傳入該瞬間即可跨日切割，不改變總時長。來源紀錄保持原樣。

切點與應扣區間由呼叫端提供。時段運算不自動扣除休息、移動或請假，不認定工作日、法定工時或給付。

### 參與日曆

[日曆投影](../../src/contexts/operations/domain/workforce-scheduling-calendar.service.ts)將一筆已結束的觀測依指定時區的當地日期切開。使用原生 Temporal 取得每日第一個有效瞬間，交給時段運算保留半開邊界。日長不預設為 24 小時，跳過的日期不產生虛構時段。結果保留總毫秒、時區、日曆識別、來源及版本。需在提供 Temporal 的執行環境使用。

呼叫端提供一份已確認完整的日曆版本，起訖日均包含在內。日期採 YYYY-MM-DD。每個片段的 events 為 null 表示超出已知範圍，空陣列表示已涵蓋但無事件。兩者均不直接推定工作日。版本內相同事件識別與內容只列一次，內容衝突、事件超出範圍、錯誤日期或時區均拒絕整批輸入。同日不同事件可以並存，節慶保留原分類。

投影不改寫原始紀錄，也不保存版本。外部同步、歷史快照保存、個人班表、假日調移和工資政策不在此運算內。

#### 台灣公開假日查詢

伺服器入口 taiwanCalendarSegments 接受 from、until 兩個 Unix 毫秒時間，僅在本機投影。首次或到期後才讀取 Google 台灣的節慶假日公開日曆，未傳送人員或出勤時段。以當次事件清單的首末事件日期為可查範圍，範圍外保留 null。範圍內空陣列只表示這份清單未列事件，無法保證官方假期完整性。Google 的國定假日及假日節慶標示均為外部參考，不能直接決定個人應出勤日或薪資。

內容版本取自排序後的事件，排除每次下載變動的匯出時間。傳輸失敗、格式不支援或未知分類使讀取失敗，不以空清單替代。輸入時間或事件身分衝突依領域驗證回傳 invalid。

#### 公開日曆版本與快取

[讀取政策](../../src/contexts/operations/domain/workforce-scheduling-calendar-cache.service.ts)以最後成功更新時間起算，未滿六小時使用目前版本，恰滿六小時由下次查詢觸發更新。時鐘早於更新時間則拒絕。傳入 taiwanCalendarSegments 的第三個參數可指定既有版本，僅讀取該快照，格式不符回傳 invalid，查無版本回傳 not-found。需重現結果的呼叫端應保留回傳的 version。

[更新流程](../../src/contexts/operations/application/workforce-calendar-cache.command.ts)先取得並驗證版次，再以一筆交易建立缺少的快照並推進指標。holidayCalendars/google-tw 保存版本、更新時間與修訂序號，versions/{version} 保存公開日曆內容，不保存個人時段。相同內容只更新指標。交易中若修訂已變更，採用先完成交易的版本。下載、驗證或交易失敗不發布新版本，不以過期資料冒充最新結果。歷史文件只建立不覆寫，讀取時驗證內容摘要。此保證適用於應用程式寫入路徑，管理員權限及備份由部署端管理。

<a id="domain-attendance-model-8"></a>

### 多圍欄證據

新簽到與簽退共用 [checkGeofences](../../src/contexts/operations/domain/workforce-attendance-check-geofence.specification.ts)。每次都必須提供並保存[定位](../../src/contexts/operations/domain/workforce-attendance-location.vo.ts)，即使沒有圍欄。開始移動會同時定位簽退來源、記下有權限的目的地，只有在該目的地定位簽到才結束移動。啟用圍欄時，至少一個中心距離加定位誤差須小於或等於其半徑。多個圍欄各自只涵蓋部分誤差範圍時不得相加。未通過時，缺少有效定位優先，其次為精度不足，最後才是範圍外。既有收據仍先驗證重送身分。
