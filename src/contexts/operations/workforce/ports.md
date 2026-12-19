# Workforce · ports

沿用 resource.human.* 與來源 activity 操作。Repository 檢查來源狀態，Workforce 在同一交易核對操作者、版本、重送指紋與有效場次。

[操作清冊](../../../../docs/development/operations.md) · [Oracle](../../../../docs/oracles/README.md)

## Human 參與配對

[Repository Activity](../../collaboration/repository/contracts/operations/activity/repository-activity.contract.ts) 沿用原操作 ID，輸入輸出依 [Human 契約](contracts/participation-schemas.ts)。[群組命令](application/commands/participation/group-check-in.ts)與 MINI App 共用[寫入用例](application/commands/participation/record-participation.ts)。

[直接操作](application/commands/participation/operate-participation.ts)先核對可選的預期身分，錯配時讀寫均不開交易。每次嘗試重驗參與資格。唯讀查詢不建寫入介面。寫入時，只有明示要求本人通知、預期身分相符且指定歸屬世代的新事件可附加通知意圖。當前授權與預期世代通過後先核對收據。新操作依序核對封存、圍籬及有效配對。透過[交易內的讀寫介面](application/ports/out/participation/participation.ts)共同提交場次、指標、收據、事件和必要待送工作。

[查詢](application/queries/participation/read-participation.ts)限制個人與管理者可見範圍，收據連結僅能取本人場次。參與日曆依台北時間彙整。見[政策測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/participation.test.ts)及[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)。

### 本人有效場次查詢

`repository.activity.readOwnActive` 經 [Repository RPC](../../../routes/functions/repository/activity/read-own-active.functions.ts) 與 [公開契約](../../collaboration/repository/contracts/operations/activity/read-own-active.contract.ts) 取得已驗證本人身分。輸入為空物件，不接受任意主體或作用域。Human 用例透過 Bootstrap 注入的查詢介面，在同一唯讀交易讀取 ActiveCheckIn、當前參與資格、Owner 世代及場次，且不修改指標、收據或事件。

| 結果                        | 語意                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| ok                          | 僅回傳本人目前可操作場次的 ownerId、repositoryId、sessionId、ownerGeneration、checkedInAt；不回傳定位 |
| none                        | 本人尚無指標                                                                                          |
| unavailable                 | 指標來源無當前資格、世代不符或已封存；不披露其識別，不讀場次                                          |
| conflict                    | 指標損壞、場次不符／已結束或簽到時間不合法；不等同可重新簽到                                          |
| unauthenticated / forbidden | 入口身分或請求資格拒絕                                                                                |

[來源查詢](application/queries/participation/active-participation.ts) 與原作用域查詢共用配對解析，保留原封存與跨庫判定規則。[領域測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/participation.test.ts) · [契約測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-activity-operation-contracts.test.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)。Rich Menu 目的頁、成功收據對帳與私聊通知尚待接入，不代表快捷操作已交付。

### 本人可參與作業探索

`repository.activity.listEligible` 經 [RPC](../../../routes/functions/repository/activity/list-eligible.functions.ts) 與 [契約](../../collaboration/repository/contracts/operations/activity/list-eligible.contract.ts) 從可信本人身分，在同一唯讀快照探索個人庫及現行組織成員庫。沿用來源可見清單，再以既有 Human 參與資格排除無完整讀權、非成員及封存庫。只回傳 ownerId、repositoryId、name、ownerGeneration、canManage（本人審批資格），空清單代表沒有合資格候選。定位及有效配對仍在原簽到交易判定；候選不是寫入授權或保留。

[查詢](application/queries/participation/eligible-participation.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)。

## 人力操作

[Resource RPC](../../../routes/functions/resource/human/human.functions.ts)使用[具名契約](contracts/operations/human/human.contract.ts)。[Repository.Action](../../../bootstrap/operations/repository/actions/human-action.server.ts)調用 Human，[Repository.Activity](../../collaboration/repository/application/queries/activity/project-human-activity.ts)依申請時間由新到舊映射授權結果，不另存副本。從打卡紀錄展開「人力參與與申請」。時間欄依裝置時區輸入，傳送 Unix 毫秒。LINE 仍僅支援既有打卡。

| resource.human 操作                                   | 輸入與結果                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| list                                                  | 當前作用域，依申請或開始時間降冪列出可見紀錄。超過 5,000 筆報錯，避免不完整清單 |
| startBreak                                            | 開始本人該類區間，回傳紀錄 ID                                                   |
| endMovement、endBreak                                 | targetId 指定當前同類區間，endMovement 只供無目的地的舊紀錄使用。               |
| requestLeave、correctParticipation                    | 起訖、原因（1 至 500 字元）。補卡可指定 sessionId，起訖均不得晚於現在           |
| approveLeave、rejectLeave、cancelLeave                | targetId 指定待審請假                                                           |
| approveCorrection、rejectCorrection、cancelCorrection | targetId 指定待審補卡                                                           |

新移動由帶 destination 的定位簽退開始，在指定庫定位簽到時結束。本人亦可在出發庫以 cancelMovement 指定該趟 targetId，原簽退保留，不建立簽到。

命令另帶 requestId。成功回傳 ok 及紀錄 ID。未登入、無權、狀態衝突與時間無效分別回傳 unauthenticated、forbidden、conflict、invalid。格式錯誤在入口拒絕。[授權與轉移](../resource/README.md#spec-第一版操作政策) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/human.test.ts) · [畫面驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/activity.spec.ts)
