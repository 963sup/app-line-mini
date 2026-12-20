# Resource · 領域與資料設計

## 設計取捨

資源配置回答「已承諾給誰」，實際使用回答「發生了什麼」。例如，技師獲得指派後可能未到場，設備已預約也可能尚未領用。兩種事實需要分別保留識別、時間及來源證據。

五類資源的競爭條件不同。共用[資源參照](../../../core/resource/resource-ref.core.ts)時保留來源命名空間與作用域。各模型自行定義數量、時間、狀態與合法操作，避免用同一個 `available` 欄位同時表示排班、餘額、庫存及讀權。

## 現行參與資料

| 資料                     | 識別與主要內容                                                                                                             | 保存與一致性                                                                                             |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 場次 `CheckInSession`    | `repositoryId / ownerId / sessionId`，含 `subject`、`ownerGeneration`、`checkedInAt`、可選的 `checkedOutAt` 與兩次定位快照 | 位於 `repositories/{repositoryId}/activityOwners/{ownerId}/activitySessions/{sessionId}`。簽退更新原場次 |
| 有效指標 `ActiveCheckIn` | `activeCheckIns/{subject}` 指向庫、Owner、場次與世代                                                                       | 以全域 User 為競爭鍵。簽到設定，簽退刪除。替換失效指標時保留舊場次                                       |
| 操作收據                 | 同一 Activity Owner 下的 `receipts/{eventId}`，保存世代與意圖指紋                                                          | 事件鍵依序取 `activity`、庫、Owner、本人、`requestId`。簽到時事件鍵也是新場次 ID                         |
| 群組互動                 | `lineGroupInteractions` 以 LINE destination 與事件識別去重                                                                 | 可保存拒絕結果。收到互動不代表已產生參與事實                                                             |
| 公開事件                 | `activity.checked-in`、`activity.checked-out` 含事件、場次、作業、本人及發生時間                                           | 有企業歸附的簽退附帶歸附版本、Owner 世代及起訖時間。定位僅留在場次                                       |
| 參與日曆                 | 依授權可見場次的簽到日期彙整                                                                                               | 查詢時計算。人員去重，次數按場次計算                                                                     |

[資料型別](../contracts/workforce-activity.schema.ts) · [收據編碼與歷史相容](../domain/workforce-attendance-check-in-receipt.model.ts) · [寫入用例](../application/workforce-record-participation.command.ts)

## 有效配對

下圖描述交易讀到的配對結果。來源恢復時重新解析仍存在的指標，歷史場次不因封存或移轉而自動簽退。

- 本人指標 （不存在）→ 無有效配對；本人指標 （識別或世代損壞）→ 衝突；本人指標 （格式有效）→ 來源授權與世代有效。
- 來源授權與世代有效 （否）→ 無有效配對；來源授權與世代有效 （是）→ 其他庫且已封存；其他庫且已封存 （是）→ 無有效配對。
- 其他庫且已封存 （否）→ 場次存在且本人、識別、世代相符且未結束；場次存在且本人、識別、世代相符且未結束 （否）→ 衝突；場次存在且本人、識別、世代相符且未結束 （是）→ 依作用域區分本庫或其他庫。

[來源解析](../application/workforce-active-participation.query.ts)保留「無有效配對」與「資料損壞」兩種結果，避免誤把損壞資料當作空位。本庫封存時可讀原配對，新增異動仍受封存限制。

## 快捷參與查詢與交易

<a id="quick-participation-design"></a>

此設計只增加本人快捷入口所需的授權讀取、介面與通知接線；不新增 Attendance Context、Redis 權威、Firestore 集合或新的簽到簽退寫入規則。沿用 [現行參與資料](#現行參與資料) 及 [契約](ports.md#human-參與配對)。產品旅程與錯誤恢復見 [PRD](PRD.md#rich-menu-participation-journey)。

- **本人有效場次查詢（來源 RPC 及快捷頁已接線）**：從可信 Session 取得 subject，在共同唯讀交易／快照讀取本人 ActiveCheckIn、來源當前資格、Owner 世代及原場次。不得由瀏覽器傳入任意 subject 或直接讀 Firestore 指標。僅在目前授權可披露時回傳 ownerId、repositoryId、sessionId、ownerGeneration、checkedInAt；作業顯示資訊由後續 UI 沿用已授權的來源讀取。區分無配對、來源不可操作、資料損壞／未確認。封存或撤權不得洩露來源細節，不得以讀取修復或刪除指標；現行具名契約及狀態見 [本人有效場次查詢](ports.md#本人有效場次查詢)。
- **可參與作業探索（來源 RPC 及快捷頁已接線）**：沿用授權資源探索，另以現有 Human 參與資格判定是否可操作（一般讀權不等於打卡資格）。候選為一個時才自動帶入；即使已取得候選仍在提交交易重驗資格及世代。
- **寫入**：重用 repository.activity.checkIn、repository.activity.checkOut；確認後以既有定位擷取及圍籬判定執行。簽到傳 ownerId、repositoryId、requestId、expectedSubject、expectedOwnerGeneration 與 location；簽退另傳來源解析的 sessionId。Actor 與時間由伺服器取得。原場次、全域有效指標、收據、事件仍按現有交易提交；同一意圖重送使用相同 requestId、作用域、世代與定位快照，禁止因逾時重新建立不同請求。
- **結果對帳**：現行寫入只回 status，成功頁不可使用瀏覽器時間推造場次。以現有收據鍵及來源授權重讀精確場次；若現行公開 list 無法可靠識別已提交的請求，補最小的本人收據查詢契約，不改寫歷史。重新開啟、恢復、切換帳戶時重新確認當前身分及意圖；未確認不得顯示成功或自動再打卡。
- **簽到／簽退本人結果通知**：通知屬於快捷入口的具名消費需求，非 Resource.Human 的新規則。由 Bootstrap 在快捷 Activity 成功來源交易內保存具名事件消費工作，消費者經已驗簽私聊設定、來源資格及收件人查核，安排單一本人通知工作，沿用 [LINE Outbox](../../../infrastructure/persistence/messaging/messaging-line-outbox.server.ts)；不能從客戶端提供收件人，亦不得在交易中呼叫 LINE。以成功操作事件與固定通知種類建立穩定 retry key；收據重送不重建通知，群組入口既有回覆不被重複派送。保留相同收件人、內容及 retry key，遵守既有期限與重驗政策。未取得可用 LINE 綁定時保留成功紀錄並區分通知不可用，不能令通知失敗反向撤銷已成立打卡。正式 Channel、其他 Human 操作結果及精確跨頁對帳仍待驗收。

| 驗收面向     | 開發完成條件                                                                               |
| ------------ | ------------------------------------------------------------------------------------------ |
| 本人查詢     | 零／一個有效場次、封存、移轉、撤權、錯誤指標及其他人資料隔離；查詢不修改資料               |
| 資格及作用域 | 單一／多個／無可參與作業；一般訪客、有讀權但無參與資格、過期世代均不得寫入                 |
| 交易與重送   | 跨庫競爭最多一筆有效簽到；指定原場次簽退；拒絕無新收據、事件或通知；相同請求重送不重複效果 |
| 定位         | 圍籬、精度、缺少座標依既有契約；定位或傳輸失敗不偽造成功                                   |
| 通知         | 成功來源與必要通知工作原子提交；重送只一筆；派送未確認不改變參與事實；無權收件人不披露資訊 |

重用 [活動交易測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)、[人力領域測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/participation.test.ts)、[瀏覽器旅程 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/activity.spec.ts)，擴充快捷入口及本人通知的獨立可觀察案例。發布門檻及真機測試見 LINE 開發指南。

## 候選資料與責任

以下是討論資料所有權所需的最小概念，尚未建立集合或寫入契約。

| 模型        | 要區分的資料                                                 | 決策理由與待定邊界                                                                                                                           |
| ----------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Human       | 人員參照、技能、需求時段、人數、具名配置、實際場次           | 本人簽到不證明已排班。個人班表依指定日曆版本投影，配置與發布權責待定。現行請假與參與紀錄不推定工時                                           |
| Financial   | 預算作用域與世代、單位、額度、用途、預留或釋放結果、交易參照 | 預算可支用量與帳本餘額可能不同。沿用 [Finance](domain/financial/model.md#budget) 與 [Points](domain/financial/points/model.md)，避免雙重扣減 |
| Physical    | 設備識別、治理範圍、可用時段、預約識別、作業參照             | 排他競爭以同設備與重疊時段判定。耗材按數量處理，無法直接套用設備預約                                                                         |
| Information | 來源、資產識別、固定版次、用途及作業引用                     | 版本可固定，讀權會改變。內容與修訂沿用 [Content](../../collaboration/repository/CONTEXT.md) 或 [Repository](../../collaboration/repository/CONTEXT.md)                         |

## 啟用條件

- **MUST** 先確認實際呼叫者、作用域、來源契約、拒絕結果及可重查的成功證據。
- **MUST** 對有競爭的配置定義一致性鍵、重送識別與失敗後的對帳方式。
- **MUST NOT** 在來源交接完成前新增第二個可寫權威，或以投影替代來源裁決。

若既有來源已能完成用例，直接沿用其公開契約。只有出現獨立決策與生命週期時，才依[責任移轉指南](../../responsibility-transfer.md)評估遷移。

## 人力紀錄

[Firestore 實作](../../../infrastructure/persistence/workforce/firestore/workforce-human.server.ts)以 Owner、儲存庫及歸屬世代的有序雜湊定位 `humanParticipation` 作用域。伺服器每次重新驗權，前端只提供預期本人與世代。

| 子集合   | 識別與用途                                                                                                     |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| records  | 建立時以本人與請求 ID 的雜湊識別。區間保存起訖，申請另存原因、狀態、決定人與時間                               |
| active   | 本人與區間種類的雜湊。移動和休息各自最多一筆開放區間。結束時驗證指定紀錄，再刪除指標                           |
| receipts | 每次成功命令建立不可變快照、目標識別及意圖指紋。與紀錄及指標同筆提交，相同意圖重送沿用原結果，同鍵不同意圖拒絕 |

補卡可引用本人同世代原場次，或直接補登完整時段。核准後查閱補正紀錄，原打卡明細、日曆、有效簽到指標及 Finance 事件維持原狀。漏簽退的有效場次仍需由本人簽退。
