# Resource · 契約與驗收

## 邊界決策與拒絕語意

| 操作語意         | 所需依據             | 成立結果           | 拒絕或重送             |
| ---------------- | -------------------- | ------------------ | ---------------------- |
| 參與配對         | 本人、場次與來源資格 | 有效配對或簽退事實 | 跨庫衝突不得覆寫       |
| 預算支用         | 授權意圖與預算世代   | 核定異動與收據     | 餘額不足不留下部分異動 |
| 引用文件         | 讀者與固定版次       | 授權內容           | 不得改取最新版本       |
| 確認群聊事項     | 主體、綁定與政策版本 | 可追溯的確認結果   | 過期或撤回時拒絕       |
| 清冊移交（內部） | 物品、數量與持有人   | 持有量變動         | 不足時不得部分扣除     |

表內為契約語意索引。下列具名操作保留發布識別、方向和相容格式。外部依賴由[章程](CONTEXT.md)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

## 操作追溯與驗收

<a id="human-參與配對"></a>
<a id="本人有效場次查詢"></a>
<a id="本人可參與作業探索"></a>

[Human 參與配對 · workforce](../workforce/ports.md)

## 實體清冊內部交易

[manageInventory](../application/resource-manage-inventory.command.ts) 使用[交易介面](../application/resource-inventory.out-port.ts)與 [Firestore 實作](../../../infrastructure/persistence/resource/firestore/resource-inventory.server.ts)。無公開 RPC、UI 或 Repository.Action 接線。呼叫端須在同一交易重驗操作者、作用域、世代與整份清冊的讀寫資格，保管人及關聯作業亦須由來源確認。內部布林參數不可接受用戶端授權聲明。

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

現階段為候選設計，Operation ID、接線、集合與跨域准入待確認。現行操作見[來源索引](../../README.md#從既有-operation-id-找來源)。

<a id="人力操作"></a>

[人力操作 · workforce](../workforce/ports.md)

## 資訊來源

[Information 純模型](domain/information/model.md)統一檔案、版次、選取、知識狀態轉移及固定引用。Resource.Information 持有並提交檔案、版次及知識來源事實，Bootstrap 在同一授權範圍內組合查詢。[驗收規格](README.md#spec-資訊清冊與固定引用)適用於兩個內部入口。無新增 RPC、集合或讀權。

| 入口                                                                     | 來源與輸出                                                                                   |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| [listInformation](../application/resource-list-information.query.ts)   | 已綁定觀看者和儲存庫的清冊來源，回傳授權摘要或不可見                                         |
| [resolveReference](../application/resource-resolve-reference.query.ts) | 作業引用與交易內的固定版次查詢，回傳核對後的引用或不可見。來源異常向上傳遞，未確認時不得寫入 |

[來源 Port](../application/resource-information-source.out-port.ts) · [查詢驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/application/information/information.test.ts) · [檔案撤權 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/read-files.test.ts) · [Issue 證據與移轉 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts)

## 財務純契約

[Financial 純模型](domain/financial/model.md)透過 [Resource 公開契約](../contracts/resource-public.api.ts)提供預算、撥配、耗用、財務意圖、費用核銷與交易證據規則；無新增 RPC 或資料集合。Resource.Financial 持有具名財務與 Points 帳本用例、原 Operation 契約、原集合及原交易接線。

| 消費者                                                                 | 交易內的責任                                                                            |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Finance 預算](../application/resource-operate-budget.command.ts)       | 先核對預算身分、歸屬與權限，再使用[容量計算與摘要](../domain/resource-financial-capacity.model.ts)        |
| [Points 具名查帳](../application/resource-operate-points.command.ts)    | 重驗授權、發行者與持有人，交由[收據投影](../domain/resource-financial-receipt.model.ts)核對意圖及來源組織 |
| [Finance 對帳](../application/resource-operate-disbursement.command.ts) | 依已核定金額核對原交易及沖銷，保留來源的拒絕與未執行語意                                |

[純規則 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/financial.test.ts) · [預算 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-budget.test.ts) · [共同提交 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-disbursement.test.ts) · [帳本隔離 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts)

## 財務與資訊用例入口

| 語意                       | Resource Application／Port                                                                                                                                                                                                                                  | 原來源接線                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 預算、支用及簽退審核       | [operateBudget](../application/resource-operate-budget.command.ts)、[operateDisbursement](../application/resource-operate-disbursement.command.ts)、[receiveCheckout](../application/resource-receive-checkout.handler.ts)                               | Finance Operation、原 Finance 集合、Points 同交易   |
| 費用申報、草稿、查詢與彙總 | [庫內申報與彙總](../application/resource-repository-expenses.service.ts)、[個人](../application/resource-manage-personal-expense.command.ts)、[群聊](../application/resource-manage-conversation-expense.command.ts)、[Port](../application/resource-expense-claim-store.out-port.ts) | 原 Finance Operation 與授權、固定證據及資料 Adapter |
| 檔案發布、歷史及擷取       | [publishRepositoryFile](../application/resource-write-file.command.ts)、[readFiles](../application/resource-read-files.query.ts)、[extractWorkItems](../application/resource-extract-work-items.query.ts)                                              | 原 Content Operation、Storage 及 Firestore          |
| 知識生命週期               | [operateKnowledgeEntry](../application/resource-manage-knowledge-entry.command.ts)、[Knowledge Port](../application/resource-knowledge-entry-store.out-port.ts)                                                                                           | Content 來源權限、固定證據及原交易                  |

Bootstrap 由 [Resource application 契約](../contracts/resource-application.api.ts) 組裝上述用例；Infrastructure 經 [Resource persistence 契約](../contracts/resource-persistence.api.ts) 實作 Port。保留原 Operation ID、集合與歷史資料，無新授權或資料移轉。

## Files

Resource.Information 持有檔案和不可變修訂。讀取及寫入由來源 Repository 的現行資格決定，下載按固定版次解析實體物件。跨域消費者在原有交易內經 Resource.Information 查核版本。Issue 證據關係仍由 Repository 寫入。[領域契約](domain/information/file/README.md) · [Content 版本查核](../../../bootstrap/operations/content/file/content-read-file-reference.server.ts) · [寫入驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/write-file.test.ts) · [讀取驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/read-files.test.ts)。

上傳前驗管理資格，發布交易重驗來源並套用[版次政策](../domain/resource-information-file.model.ts)。封存後僅允許內容相符的舊收據重送。明確失敗或重送僅清理本次未採用的物件，提交結果不明時保留。

擷取前逐檔解析授權版次，驗大小、SHA-256 與 PDF 檔頭。Information 在預檢、每次辨識前及回傳前重驗同一歸屬世代與寫權。[擷取 Adapter](../../../adapters/out/integrations/integrations-work-item-extraction.server.ts)處理期限、完整性、模型欄位及安全錯誤映射。每檔最多 200 列，僅供預覽，待使用者確認後由 Repository 提交分支。

[提取工項](../contracts/resource-file-extract-work-items.contract.ts)每檔上限 4 MiB，模型每檔 150 秒、全批 240 秒。區分版次查詢失敗、物件不存在、儲存服務拒絕與串流不完整。辨識錯誤只回分類及選取位置，介面標示檔名與版次。失敗不自動重送或部分寫入。

## 知識條目

既有 `POST /api/knowledge/entries` 保留 `knowledge.knowledgeEntry.*` 的 read、draft、verify、publish、withdraw 五個 Operation ID。`operateKnowledgeEntry` 在同一 UnitOfWork 讀取來源權限、歸屬世代、條目與證據。Bootstrap 注入 Repository 查詢、File 版次查詢與交易執行器。實體集合沿用 `knowledgeEntries`，文件鍵與儲存欄位不變。

[HTTP](../../../routes/api/knowledge/entries/route.ts) · [輸入輸出及 Operation ID](../contracts/resource-knowledge-entry-knowledge-entry.contract.ts) · [Bootstrap](../../../bootstrap/operations/content/content-knowledge-entry.server.ts) · [用例](../application/resource-manage-knowledge-entry.command.ts) · [出站 Port](../application/resource-knowledge-entry-store.out-port.ts) · [Firestore Adapter](../../../infrastructure/persistence/resource/firestore/resource-knowledge-entry.server.ts) · [隔離交易驗證 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

<a id="intangible--ai-群組助理"></a>
<a id="群聊與證據"></a>
<a id="群聊摘要"></a>

[Intangible · AI 群組助理 · channel](../../communication/channel/ports.md)

**Current · resource** — Keep published IDs stable. Translate external facts at the consuming port and retain transaction scope. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
