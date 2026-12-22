# 出勤與工時 · 不變量與驗收

驗收反例：重送已完成的簽退，不得結束另一場次或再次產生給付。

[模組清冊](README.md) · [領域模型](workforce.model.md) · [不變量](workforce.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

## 決策條件

- **MUST** 工時以組織與成員為界，逐庫比對當前組織及所有權世代後才彙總。組織 Owner 不得自審，個人庫不得提供組織工時。見 [HUMAN-ORG-01](../oracles/workforce/organization-time.md)。重複觀測與重複扣除不改變時長。每日有效工時等於正常工時與加班候選之和，每毫秒至多消耗一次週期額度。見 [HUMAN-WORK-01](../oracles/workforce/working-time.md)。
- **MUST NOT** 缺少班表或政策時套用預設上限、推定整段加班或自動產生應付款。

- **MUST** 出勤、移動及成對觀察、班表、假別與更正。人力指派不構成出勤，觀察期間不自動變為核定工時。
- **MUST NOT** 從快取、路徑或外部識別推定有效資格。
- **SHOULD** 驗證過期世代、跨庫雙簽、重複請假、逆序時間、審核失敗後不得部分成立。

<a id="ports"></a>

## 契約與驗收

沿用 resource.human.* 與來源 activity 操作。Repository 檢查來源狀態，Workforce 在同一交易核對操作者、版本、重送指紋與有效場次。

### Human 參與配對

[Repository Activity](../../src/contexts/operations/contracts/workforce-activity-repository-activity.contract.ts) 沿用原操作 ID，輸入輸出依 [Human 契約](../../src/contexts/operations/contracts/workforce-participation-schemas.schema.ts)。[群組命令](../../src/contexts/communication/application/channel-group-check-in.command.ts)只交接定位簽到簽退至 MINI App 的[寫入用例](../../src/contexts/operations/application/workforce-record-participation.command.ts)；休息委由 [Workforce 區間用例](../../src/contexts/operations/application/workforce-manage-human.command.ts)。

[直接操作](../../src/contexts/operations/application/workforce-operate-participation.command.ts)先核對可選的預期身分，錯配時讀寫均不開交易。每次嘗試重驗參與資格。唯讀查詢不建寫入介面。寫入時，只有明示要求本人通知、預期身分相符且指定歸屬世代的新事件可附加通知意圖。當前授權與預期世代通過後先核對收據。新操作依序核對封存、圍籬及有效配對。透過[交易內的讀寫介面](../../src/contexts/operations/ports/outbound/workforce-participation.out-port.ts)共同提交場次、指標、收據、事件和必要待送工作。

[查詢](../../src/contexts/operations/application/workforce-read-participation.query.ts)限制個人與管理者可見範圍，收據連結僅能取本人場次。參與日曆依台北時間彙整。查詢鍵與請求的預期身分都取自檢視者，受查成員只用於篩選。

[組織工時](../../src/contexts/operations/application/workforce-organization-time.command.ts)每次重試重新核對組織、管理者和成員。只有交易成功且未排班的查詢才在交易外取得預設日曆，失敗回傳空版次，已排定期間保留指定版次。發布或審核後，依原請求檢視者及組織刷新工時與跨庫出勤，衝突或結果不明也重讀，不自動重送。[交易與日曆](../../tests/properties/properties-workforce-time.test.ts) · [查詢隔離](../../tests/properties/properties-query-boundary.test.ts)

#### 本人有效場次查詢

`repository.activity.readOwnActive` 經 [Repository RPC](../../src/contexts/operations/adapters/inbound/functions/workforce/activity/read-own-active.functions.ts) 與 [公開契約](../../src/contexts/operations/contracts/workforce-activity-read-own-active.contract.ts) 取得已驗證本人身分。輸入為空物件，不接受任意主體或作用域。Human 用例透過 Bootstrap 注入的查詢介面，在同一唯讀交易讀取 ActiveCheckIn、當前參與資格、Owner 世代及場次，且不修改指標、收據或事件。

| 結果                        | 語意                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| ok                          | 僅回傳本人目前可操作場次的 ownerId、repositoryId、sessionId、ownerGeneration、checkedInAt；不回傳定位 |
| none                        | 本人尚無指標                                                                                          |
| unavailable                 | 指標來源無當前資格、世代不符或已封存；不披露其識別，不讀場次                                          |
| conflict                    | 指標損壞、場次不符／已結束或簽到時間不合法；不等同可重新簽到                                          |
| unauthenticated / forbidden | 入口身分或請求資格拒絕                                                                                |

[來源查詢](../../src/contexts/operations/application/workforce-active-participation.query.ts) 與原作用域查詢共用配對解析，保留原封存與跨庫判定規則。Rich Menu 目的頁、成功收據對帳與私聊通知尚待接入，不代表快捷操作已交付。

#### 本人可參與作業探索

`repository.activity.listEligible` 經 [RPC](../../src/contexts/operations/adapters/inbound/functions/workforce/activity/list-eligible.functions.ts) 與 [契約](../../src/contexts/operations/contracts/workforce-activity-list-eligible.contract.ts) 從可信本人身分，在同一唯讀快照探索個人庫及現行組織成員庫。沿用來源可見清單，再以既有 Human 參與資格排除無完整讀權、非成員及封存庫。只回傳 ownerId、repositoryId、name、ownerGeneration、canManage（本人審批資格），空清單代表沒有合資格候選。定位及有效配對仍在原簽到交易判定；候選不是寫入授權或保留。

### 人力操作

[Resource RPC](../../src/contexts/operations/adapters/inbound/functions/workforce/human/human.functions.ts)使用[具名契約](../../src/contexts/operations/contracts/workforce-human-human.contract.ts)。[Repository.Action](../../src/bootstrap/operations/workforce/workforce-human.server.ts)調用 Human，[Repository.Activity](../../src/contexts/operations/application/workforce-project-human-activity.query.ts)依申請時間由新到舊映射授權結果，不另存副本。從打卡紀錄展開「人力參與與申請」。時間欄依裝置時區輸入，傳送 Unix 毫秒。LINE 仍僅支援既有打卡。

| resource.human 操作                                   | 輸入與結果                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| list                                                  | 當前作用域，依申請或開始時間降冪列出可見紀錄。附帶當下來源審核條件允許的 availableReviewActions（含本人撤回），以及本人依當前有效指標、全域旅程與時間投影的 availableIntervalActions（startBreak、endBreak、cancelMovement，結束／取消含 targetId）。兩者皆非寫入授權；命令仍於原交易重驗當前資格、狀態與時間。歷史紀錄只能呈現或導覽，不決定可用區間命令。超過 5,000 筆報錯，避免不完整清單 |
| startBreak                                            | 開始本人該類區間，回傳紀錄 ID                                                                                                                                                                                                                                                                                                                                                                                  |
| endBreak                                 | targetId 指定本人當前休息區間。                                                                                                                                                                                                                                                                                                                                              |
| requestLeave、correctParticipation                    | 起訖、原因（1 至 500 字元）。補卡可指定 sessionId，起訖均不得晚於現在                                                                                                                                                                                                                                                                                                                                          |
| approveLeave、rejectLeave、cancelLeave                | targetId 指定待審請假                                                                                                                                                                                                                                                                                                                                                                                          |
| approveCorrection、rejectCorrection、cancelCorrection | targetId 指定待審補卡                                                                                                                                                                                                                                                                                                                                                                                          |

新移動由帶 destination 的定位簽退開始，在指定庫定位簽到時結束。本人亦可在出發庫以 cancelMovement 指定該趟 targetId，原簽退保留，不建立簽到。

命令另帶 requestId。成功回傳 ok 及紀錄 ID。未登入、無權、狀態衝突與時間無效分別回傳 unauthenticated、forbidden、conflict、invalid。格式錯誤在入口拒絕。[授權與轉移](resource.model.md#cases) ·

## Workforce 驗收限制

- **MUST** 以使用者維護全域有效場次。結束移動須同時核對兩端、世代與旅程。保留原觀察，申請人不得自行核准。區間採半開毫秒，未結束不計長度。
- **MUST NOT** 在 Domain 直接查詢資料庫、系統時鐘或傳輸服務。
- **SHOULD** 對照[模型](workforce.model.md#model)驗證過期世代、跨庫雙簽、重複請假、逆序時間、審核失敗後不得部分成立。

## Human · Participation

- **MUST** Use the [model](workforce.model.md#domain-attendance-model) to determine participation, geofences, pairing, movement, breaks, corrections, and leave. Reject mismatched expected identities before reading or writing. Use competition across Owners and Repositories for the same User, transfers, late checkout, and redelivery to verify that at most one valid pairable session exists globally.
- **MUST** Retain original observations and distinguish corrections from original values. Verify that users cannot approve their own attendance corrections or leave, and that checkout supplies review evidence only and cannot determine working hours or award points.
