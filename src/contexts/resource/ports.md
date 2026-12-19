# Resource · 契約與驗收

## Human 參與配對

[Repository Activity](../repository/contracts/operations/activity/repository-activity.contract.ts) 沿用原操作 ID，輸入輸出依 [Human 契約](contracts/participation-schemas.ts)。[群組命令](application/commands/human/group-check-in.ts)與 MINI App 共用[寫入用例](application/commands/human/record-participation.ts)。

[直接操作](application/commands/human/operate-participation.ts)先核對可選的預期身分，錯配時讀寫均不開交易。每次嘗試重驗參與資格。唯讀查詢不建寫入介面。寫入時，只有明示要求本人通知、預期身分相符且指定歸屬世代的新事件可附加通知意圖。當前授權與預期世代通過後先核對收據。新操作依序核對封存、圍籬及有效配對。透過[交易內的讀寫介面](application/ports/out/human/participation.ts)共同提交場次、指標、收據、事件和必要待送工作。

[查詢](application/queries/human/read-participation.ts)限制個人與管理者可見範圍，收據連結僅能取本人場次。參與日曆依台北時間彙整。見[政策測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/participation.test.ts)及[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)。

### 本人有效場次查詢

`repository.activity.readOwnActive` 經 [Repository RPC](../../routes/functions/repository/activity/read-own-active.functions.ts) 與 [公開契約](../repository/contracts/operations/activity/read-own-active.contract.ts) 取得已驗證本人身分。輸入為空物件，不接受任意主體或作用域。Human 用例透過 Bootstrap 注入的查詢介面，在同一唯讀交易讀取 ActiveCheckIn、當前參與資格、Owner 世代及場次，且不修改指標、收據或事件。

| 結果                        | 語意                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| ok                          | 僅回傳本人目前可操作場次的 ownerId、repositoryId、sessionId、ownerGeneration、checkedInAt；不回傳定位 |
| none                        | 本人尚無指標                                                                                          |
| unavailable                 | 指標來源無當前資格、世代不符或已封存；不披露其識別，不讀場次                                          |
| conflict                    | 指標損壞、場次不符／已結束或簽到時間不合法；不等同可重新簽到                                          |
| unauthenticated / forbidden | 入口身分或請求資格拒絕                                                                                |

[來源查詢](application/queries/human/active-participation.ts) 與原作用域查詢共用配對解析，保留原封存與跨庫判定規則。[領域測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/participation.test.ts) · [契約測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-activity-operation-contracts.test.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)。Rich Menu 目的頁、成功收據對帳與私聊通知尚待接入，不代表快捷操作已交付。

### 本人可參與作業探索

`repository.activity.listEligible` 經 [RPC](../../routes/functions/repository/activity/list-eligible.functions.ts) 與 [契約](../repository/contracts/operations/activity/list-eligible.contract.ts) 從可信本人身分，在同一唯讀快照探索個人庫及現行組織成員庫。沿用來源可見清單，再以既有 Human 參與資格排除無完整讀權、非成員及封存庫。只回傳 ownerId、repositoryId、name、ownerGeneration、canManage（本人審批資格），空清單代表沒有合資格候選。定位及有效配對仍在原簽到交易判定；候選不是寫入授權或保留。

[查詢](application/queries/human/eligible-participation.ts) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)。

## 實體清冊內部交易

[manageInventory](application/commands/physical/manage-inventory.ts) 使用[交易介面](application/ports/out/physical/inventory.ts)與 [Firestore 實作](../../infrastructure/persistence/resource/firestore/inventory.server.ts)。無公開 RPC、UI 或 Repository.Action 接線。呼叫端須在同一交易重驗操作者、作用域、世代與整份清冊的讀寫資格，保管人及關聯作業亦須由來源確認。內部布林參數不可接受用戶端授權聲明。

- 同作用域、世代、操作者與請求識別下，相同意圖回傳原 ID，異意圖衝突。新異動核對預期版本，物品、不可覆寫的紀錄與收據同時提交。
- list 按物品 ID 升序每頁 50 筆，以 next 續讀。get 讀單件。history 按版本降序每次最多 50 筆，以下一頁之前的末筆版本續讀。
- [領域測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/item.test.ts)驗證數量及狀態。[交易測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/physical-inventory.test.ts)驗證分頁、隔離、競爭、重送與回滾。

## 設備預約候選契約

首個候選操作是為指定作業預約設備時段。實作前先與實際消費者確認可信操作者、作業與設備識別、授權範圍、時段、請求識別及結果契約。

| 候選驗收情境                 | 應觀察的結果                                       |
| ---------------------------- | -------------------------------------------------- |
| 合格操作者預約可用設備       | 資源來源保存承諾，作業可關聯預約識別。             |
| 同設備的排他預約競爭重疊時段 | 最多一筆成立，拒絕端沒有成功承諾。                 |
| 成功後重送相同意圖           | 沿用已確認結果，沒有第二筆預約，讀取仍依當前資格。 |
| 來源拒絕或結果未確認         | 作業端保持未確認或拒絕，依來源契約對帳。           |

現階段為候選設計，Operation ID、接線、集合與跨域准入待確認。現行操作見[來源索引](../README.md#從既有-operation-id-找來源)。

## 人力操作

[Resource RPC](../../routes/functions/resource/human/human.functions.ts)使用[具名契約](contracts/operations/human/human.contract.ts)。[Repository.Action](../../bootstrap/operations/repository/actions/human-action.server.ts)調用 Human，[Repository.Activity](../repository/application/queries/activity/project-human-activity.ts)依申請時間由新到舊映射授權結果，不另存副本。從打卡紀錄展開「人力參與與申請」。時間欄依裝置時區輸入，傳送 Unix 毫秒。LINE 仍僅支援既有打卡。

| resource.human 操作                                   | 輸入與結果                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------------- |
| list                                                  | 當前作用域，依申請或開始時間降冪列出可見紀錄。超過 5,000 筆報錯，避免不完整清單 |
| startBreak                                            | 開始本人該類區間，回傳紀錄 ID                                                   |
| endMovement、endBreak                                 | targetId 指定當前同類區間，endMovement 只供無目的地的舊紀錄使用。               |
| requestLeave、correctParticipation                    | 起訖、原因（1 至 500 字元）。補卡可指定 sessionId，起訖均不得晚於現在           |
| approveLeave、rejectLeave、cancelLeave                | targetId 指定待審請假                                                           |
| approveCorrection、rejectCorrection、cancelCorrection | targetId 指定待審補卡                                                           |

新移動由帶 destination 的定位簽退開始，在指定庫定位簽到時結束。本人亦可在出發庫以 cancelMovement 指定該趟 targetId，原簽退保留，不建立簽到。

命令另帶 requestId。成功回傳 ok 及紀錄 ID。未登入、無權、狀態衝突與時間無效分別回傳 unauthenticated、forbidden、conflict、invalid。格式錯誤在入口拒絕。[授權與轉移](README.md#spec-第一版操作政策) · [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/human.test.ts) · [畫面驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/activity.spec.ts)

## 資訊來源

[Information 純模型](domain/information/model.md)統一檔案、版次、選取、知識狀態轉移及固定引用。Resource.Information 持有並提交檔案、版次及知識來源事實，Bootstrap 在同一授權範圍內組合查詢。[驗收規格](README.md#spec-資訊清冊與固定引用)適用於兩個內部入口。無新增 RPC、集合或讀權。

| 入口                                                                     | 來源與輸出                                                                                   |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| [listInformation](application/queries/information/list-information.ts)   | 已綁定觀看者和儲存庫的清冊來源，回傳授權摘要或不可見                                         |
| [resolveReference](application/queries/information/resolve-reference.ts) | 作業引用與交易內的固定版次查詢，回傳核對後的引用或不可見。來源異常向上傳遞，未確認時不得寫入 |

[來源 Port](application/ports/out/information/information-source.ts) · [查詢驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/application/information/information.test.ts) · [檔案撤權 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/read-files.test.ts) · [Issue 證據與移轉 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts)

## 財務純契約

[Financial 純模型](domain/financial/model.md)透過 [Resource 公開契約](contracts/index.ts)提供預算、撥配、耗用、財務意圖、費用核銷與交易證據規則；無新增 RPC 或資料集合。Resource.Financial 持有具名財務與 Points 帳本用例、原 Operation 契約、原集合及原交易接線。

| 消費者                                                                 | 交易內的責任                                                                            |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Finance 預算](application/commands/financial/operate-budget.ts)       | 先核對預算身分、歸屬與權限，再使用[容量計算與摘要](domain/financial/capacity.ts)        |
| [Points 具名查帳](application/commands/financial/operate-points.ts)    | 重驗授權、發行者與持有人，交由[收據投影](domain/financial/receipt.ts)核對意圖及來源組織 |
| [Finance 對帳](application/commands/financial/operate-disbursement.ts) | 依已核定金額核對原交易及沖銷，保留來源的拒絕與未執行語意                                |

[純規則 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/financial.test.ts) · [預算 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-budget.test.ts) · [共同提交 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-disbursement.test.ts) · [帳本隔離 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts)

## 財務與資訊用例入口

| 語意                       | Resource Application／Port                                                                                                                                                                                                                                  | 原來源接線                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 預算、支用及簽退審核       | [operateBudget](application/commands/financial/operate-budget.ts)、[operateDisbursement](application/commands/financial/operate-disbursement.ts)、[receiveCheckout](application/event-handlers/financial/receive-checkout.ts)                               | Finance Operation、原 Finance 集合、Points 同交易   |
| 費用申報、草稿、查詢與彙總 | [庫內申報與彙總](application/services/financial/repository-expenses.ts)、[個人](application/commands/financial/manage-personal-expense.ts)、[群聊](application/commands/financial/manage-conversation-expense.ts)、[Port](application/ports/out/financial/) | 原 Finance Operation 與授權、固定證據及資料 Adapter |
| 檔案發布、歷史及擷取       | [publishRepositoryFile](application/commands/information/write-file.ts)、[readFiles](application/queries/information/read-files.ts)、[extractWorkItems](application/queries/information/extract-work-items.ts)                                              | 原 Content Operation、Storage 及 Firestore          |
| 知識生命週期               | [operateKnowledgeEntry](application/commands/information/manage-knowledge-entry.ts)、[Knowledge Port](application/ports/out/information/knowledge-entry-store.ts)                                                                                           | Content 來源權限、固定證據及原交易                  |

Bootstrap 由 [Resource application 契約](contracts/application.ts) 組裝上述用例；Infrastructure 經 [Resource persistence 契約](contracts/persistence.ts) 實作 Port。保留原 Operation ID、集合與歷史資料，無新授權或資料移轉。

## Files

Resource.Information 持有檔案和不可變修訂。讀取及寫入由來源 Repository 的現行資格決定，下載按固定版次解析實體物件。跨域消費者在原有交易內經 Resource.Information 查核版本。Issue 證據關係仍由 Repository 寫入。[領域契約](domain/information/file/README.md) · [Content 版本查核](../../bootstrap/operations/content/file/read-file-reference.server.ts) · [寫入驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/write-file.test.ts) · [讀取驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/read-files.test.ts)。

上傳前驗管理資格，發布交易重驗來源並套用[版次政策](domain/information/file.ts)。封存後僅允許內容相符的舊收據重送。明確失敗或重送僅清理本次未採用的物件，提交結果不明時保留。

擷取前逐檔解析授權版次，驗大小、SHA-256 與 PDF 檔頭。Information 在預檢、每次辨識前及回傳前重驗同一歸屬世代與寫權。[擷取 Adapter](../../adapters/out/integrations/work-item-extraction.server.ts)處理期限、完整性、模型欄位及安全錯誤映射。每檔最多 200 列，僅供預覽，待使用者確認後由 Repository 提交分支。

[提取工項](contracts/operations/file/extract-work-items.contract.ts)每檔上限 4 MiB，模型每檔 150 秒、全批 240 秒。區分版次查詢失敗、物件不存在、儲存服務拒絕與串流不完整。辨識錯誤只回分類及選取位置，介面標示檔名與版次。失敗不自動重送或部分寫入。

## 知識條目

既有 `POST /api/knowledge/entries` 保留 `knowledge.knowledgeEntry.*` 的 read、draft、verify、publish、withdraw 五個 Operation ID。`operateKnowledgeEntry` 在同一 UnitOfWork 讀取來源權限、歸屬世代、條目與證據。Bootstrap 注入 Repository 查詢、File 版次查詢與交易執行器。實體集合沿用 `knowledgeEntries`，文件鍵與儲存欄位不變。

[HTTP](../../routes/api/knowledge/entries/route.ts) · [輸入輸出及 Operation ID](contracts/operations/knowledge-entry/knowledge-entry.contract.ts) · [Bootstrap](../../bootstrap/operations/content/knowledge-entry.server.ts) · [用例](application/commands/information/manage-knowledge-entry.ts) · [出站 Port](application/ports/out/information/knowledge-entry-store.ts) · [Firestore Adapter](../../infrastructure/persistence/resource/firestore/knowledge-entry.server.ts) · [隔離交易驗證 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

## Intangible · AI 群組助理

[應用入口](contracts/application.ts) 透過 [Conversation Ports](application/ports/out/intangible/conversation/) 使用來源授權、快照、媒體、模型及投遞。群組設定、LINE 事件與排程共用現行綁定與期限檢查。[操作輸入](contracts/operations/conversation.input.ts) 保留 Repository 作用域及既有動作名稱。跨來源寫入沿用同一交易。
