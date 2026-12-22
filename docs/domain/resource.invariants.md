# 資源投入與帳務 · 不變量與驗收

驗收反例：同一筆核銷重送時檢查原始交易、額度與固定版次證據，避免二次入帳。

[模組清冊](README.md) · [領域模型](resource.model.md) · [不變量](resource.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="rules"></a>

## 決策條件

### Boundary review

- **MUST** Classify the input by what the actor can commit, use, preserve or release. Apply the [Resource domain decisions](#domain-rules) even when a different Context initiates the operation.
- **MUST NOT** Treat a planning request, an assigned Issue or an accepted observation as sufficient evidence of an allocation, payment or publication.
- **SHOULD** Compare two requests for the same input. Explain whether they compete for a unit, a time interval, an entitlement or access to a fixed source, and what remains available after acceptance.
- **MUST** Verify the unit and applicable period of each input before combining availability or usage.

- **MUST** Consume IAM eligibility and source facts via named Ports. Workforce resolves group targets and chooses participation scope, reauthorization and private-result intent. Financial owns claim access across single reads, lists and totals. Information owns publication, replay, cleanup and per-batch generation checks. File custody grants no access to Repository content or recipients. [Charter](resource.model.md#scope) · [Ports](#ports)

- **MUST** Classify resource inputs by demand, availability, commitment, usage and evidence; keep actual models in the deciding Context. Preserve source lifecycles, named Ports and original consistency boundaries.
- **MUST NOT** Create a generic Resource aggregate, parallel sources or independent commits for jointly required writes.
- **MUST** Treat Intangible as a classification only. Channel owns inference budget, collection, evidence and binding. Notification owns digest eligibility. Preserve source authorization and atomic writes.
- **MUST** Keep [Human capacity](resource.model.md#domain-human-model) separate from participation eligibility, global pairing, movement, breaks, corrections and leave in Workforce; consume Account identity/roster and IAM eligibility. Participation is not staffing availability, approved hours or payment eligibility.
- **MUST** Keep [Financial](resource.model.md#domain-financial-model) capacity, allocation, consumption, intent, expense, receipt and Points ledger models, use cases, contracts and collection ownership in Resource; Bootstrap binds authorized transaction Ports. Preserve published Finance and Points Operation IDs, immutable enterprise ledger entries and transaction boundaries. Reject organization-only issuers.
- **MUST** For [Physical](resource.model.md#domain-physical-model), distinguish reusable assets, consumables and space. Exclusive reservations require availability checks and atomic source commitment; candidate policy cannot authorize a reservation.
- **MUST** Keep [Information](resource.model.md#domain-information-model) file/revision, extraction, knowledge lifecycle and fixed-reference models and use cases here. Resource owns their source Operation contracts, files, immutable revisions, knowledge publication and retention. Repository.Content owns announcements. Repository retains work references and decides whether to adopt evidence supplied by Information or a confirmed Channel source. Build inventories from authorized summaries and resolve the exact source, scope, asset and revision under the caller's current authorization.
- **MUST NOT** Create a second content store, substitute a latest revision for a pinned one, or infer read access from references.

- **MUST** Keep resource decisions and their evidence with the owning dimension. Map participation from Workforce, review or ledger results from Financial, custody movements from Physical and revision or publication facts from Information only when authorized. Preserve Repository work observations and references. For each Activity mapping, specify the source operation, stable fact and work identities, current reader, permitted fields and replay behavior in [Ports](#ports). Test denial and replay through both ends. Require an actual consumer before adding a mapping.

### Scoped governance

- **MUST** Read and apply [Financial and Points constraints](#domain-financial-governance) for any financial or ledger decision, including Application, Adapters and cross-Context consumers.

- **MUST** Read and apply [knowledge constraints](resource.model.md#domain-information-model) for knowledge publication, eligibility and disclosure regardless of edit location.

### L3 authority review

- **MUST** Apply [Operations](../../src/contexts/operations/AGENTS.md) alongside the current charter. Preserve Financial, Human, Information, Intangible and Physical. Separate capacity, consumption, fixed evidence and rights.
- **MUST NOT** Infer pay from attendance or treat embeddings as a business entitlement.
- **SHOULD** Test competing reservations, revoked evidence and corrections separately.

<a id="ports"></a>

## 契約與驗收

### 邊界決策與拒絕語意

| 操作語意         | 所需依據             | 成立結果           | 拒絕或重送             |
| ---------------- | -------------------- | ------------------ | ---------------------- |
| 參與配對         | 本人、場次與來源資格 | 有效配對或簽退事實 | 跨庫衝突不得覆寫       |
| 預算支用         | 授權意圖與預算世代   | 核定異動與收據     | 餘額不足不留下部分異動 |
| 引用文件         | 讀者與固定版次       | 授權內容           | 不得改取最新版本       |
| 確認群聊事項     | 主體、綁定與政策版本 | 可追溯的確認結果   | 過期或撤回時拒絕       |
| 清冊移交（候選） | 物品、數量與持有人   | 持有量變動         | 不足時不得部分扣除     |

表內為契約語意索引。下列已發布操作保留識別、方向和相容格式；候選操作不代表現有能力。外部依賴由[章程](resource.model.md#scope)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

<a id="ports-3"></a>

### 實體清冊候選交易

未接線的清冊用例、Port 與 Firestore Adapter 已移除；無公開 RPC、UI 或 Repository.Action，保留 `physicalInventory` 既有集合名稱及歷史保管責任，不移動或刪除資料。待真實消費者成立再實作。來源須在同一交易重驗操作者、作用域、世代、讀寫資格、保管人及關聯作業；不可接受用戶端授權聲明。

- 同作用域、世代、操作者與請求識別下，相同意圖回傳原 ID，異意圖衝突。新異動核對預期版本，物品、不可覆寫的紀錄與收據同時提交。
- list 按物品 ID 升序每頁 50 筆，以 next 續讀。get 讀單件。history 按版本降序每次最多 50 筆，以下一頁之前的末筆版本續讀。
- 驗證數量及狀態。驗證分頁、隔離、競爭、重送與回滾。

<a id="ports-4"></a>

### 設備預約候選契約

首個候選操作是為指定作業預約設備時段。實作前先與實際消費者確認可信操作者、作業與設備識別、授權範圍、時段、請求識別及結果契約。

| 候選驗收情境                 | 應觀察的結果                                       |
| ---------------------------- | -------------------------------------------------- |
| 合格操作者預約可用設備       | 資源來源保存承諾，作業可關聯預約識別。             |
| 同設備的排他預約競爭重疊時段 | 最多一筆成立，拒絕端沒有成功承諾。                 |
| 成功後重送相同意圖           | 沿用已確認結果，沒有第二筆預約，讀取仍依當前資格。 |
| 來源拒絕或結果未確認         | 作業端保持未確認或拒絕，依來源契約對帳。           |

現階段為候選設計，Operation ID、接線、集合與跨域准入待確認。現行操作見[來源索引](../../src/contexts/README.md#從既有-operation-id-找來源)。

<a id="ports-5"></a>

### 資訊來源

[Information 純模型](resource.model.md#domain-information-model)統一檔案、版次、選取、知識狀態轉移及固定引用。Resource.Information 持有並提交檔案、版次及知識來源事實，Bootstrap 在同一授權範圍內組合查詢。[驗收規格](resource.model.md#cases)適用於兩個內部入口。無新增 RPC、集合或讀權。

| 入口                                                                                                                                           | 來源與輸出                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [readFiles](../../src/contexts/operations/application/resource-read-files.query.ts)                                                            | 已綁定觀看者和儲存庫的清冊來源，回傳授權摘要或不可見                                         |
| [contentFileRevisionExists](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts) | 所屬作業交易授權後核對指定資產與版次，只回傳證據成立與否。來源異常向上傳遞，未確認時不得寫入 |

### 財務純契約

[Financial 純模型](resource.model.md#domain-financial-model)透過 [Resource 公開契約](../../src/contexts/operations/contracts/resource-public.api.ts)提供預算、撥配、耗用、財務意圖、費用核銷與交易證據規則；無新增 RPC 或資料集合。Resource.Financial 持有具名財務與 Points 帳本用例、原 Operation 契約、原集合及原交易接線。

| 消費者                                                                                             | 交易內的責任                                                                                                                      |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| [Finance 預算](../../src/contexts/operations/application/resource-operate-budget.command.ts)       | 先核對預算身分、歸屬與權限，再使用[容量計算與摘要](../../src/contexts/operations/domain/resource-financial-capacity.vo.ts)        |
| [Points 具名查帳](../../src/contexts/operations/application/resource-operate-points.command.ts)    | 重驗授權、發行者與持有人，交由[收據投影](../../src/contexts/operations/domain/resource-financial-receipt.vo.ts)核對意圖及來源組織 |
| [Finance 對帳](../../src/contexts/operations/application/resource-operate-disbursement.command.ts) | 依已核定金額核對原交易及沖銷，保留來源的拒絕與未執行語意                                                                          |

### 財務與資訊用例入口

| 語意                       | Resource Application／Port                                                                                                                                                                                                                                                                                                                                                                           | 原來源接線                                          |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| 預算、支用及簽退審核       | [operateBudget](../../src/contexts/operations/application/resource-operate-budget.command.ts)、[operateDisbursement](../../src/contexts/operations/application/resource-operate-disbursement.command.ts)、[receiveCheckout](../../src/contexts/operations/application/resource-receive-checkout.handler.ts)                                                                                          | Finance Operation、原 Finance 集合、Points 同交易   |
| 費用申報、草稿、查詢與彙總 | [庫內申報與彙總](../../src/contexts/operations/application/resource-repository-expenses.service.ts)、[個人](../../src/contexts/operations/application/resource-manage-personal-expense.command.ts)、[群聊](../../src/contexts/operations/application/resource-manage-conversation-expense.command.ts)、[Port](../../src/contexts/operations/ports/outbound/resource-expense-claim-store.out-port.ts) | 原 Finance Operation 與授權、固定證據及資料 Adapter |
| 檔案發布、歷史及擷取       | [publishRepositoryFile](../../src/contexts/operations/application/resource-write-file.command.ts)、[readFiles](../../src/contexts/operations/application/resource-read-files.query.ts)、[extractWorkItems](../../src/contexts/operations/application/resource-extract-work-items.query.ts)                                                                                                           | 原 Content Operation、Storage 及 Firestore          |
| 知識生命週期               | [operateKnowledgeEntry](../../src/contexts/operations/application/resource-manage-knowledge-entry.command.ts)、[Knowledge Port](../../src/contexts/operations/ports/outbound/resource-knowledge-entry-store.out-port.ts)                                                                                                                                                                             | Repository 來源權限、固定證據及原交易               |

Bootstrap 由 [Resource application 契約](../../src/contexts/operations/contracts/resource-application.api.ts) 組裝上述用例；Infrastructure 經 [Resource persistence 契約](../../src/contexts/operations/contracts/resource-persistence.api.ts) 實作 Port。保留原 Operation ID、集合與歷史資料，無新授權或資料移轉。

<a id="ports-8"></a>

### Files

Resource.Information 持有檔案和不可變修訂。讀取及寫入由來源 Repository 的現行資格決定，下載按固定版次解析實體物件。跨域消費者在原有交易內經 Resource.Information 查核精確版次。持久化轉接器只接受直接文件鍵，不將斜線路徑解析為巢狀文件或別名；非法鍵不讀取 Provider。Issue 證據關係仍由 Repository 寫入，無效歷史引用不自動修復。[領域契約](resource.model.md#domain-information-file-cases) · [Content 版本查核](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts)。

上傳前以工作階段辨識主體。表單提供 expectedSubject 時必須相符，既有省略此欄的請求沿用工作階段。Repository 的 writeRole 同時約束預檢與提交。發布交易重驗歸屬及世代，依[版次政策](../../src/contexts/operations/domain/resource-information-file.aggregate.ts)辨識舊收據，再檢查新寫入所需的未封存狀態與目前版次。舊收據即使在更新或封存後也必須重驗權限。

| 暫存與提交結果                 | [發布用例](../../src/contexts/operations/application/resource-write-file.command.ts)的處理 |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| 尚未上傳或上傳未確認           | 不提交中繼資料。上傳回應遺失可能留下物件                                                   |
| 採用本次物件                   | 同交易建立 fileRevisions、更新 files，保留該物件                                           |
| 明確拒絕、未採用或重放另一路徑 | 只清除本次新路徑。清除失敗傳回錯誤，保留原收據                                             |
| 提交拋錯，結果未知             | 不刪除。重查清單與歷史，可按原意圖同鍵重送。重送不處置早先結果未知的物件                   |

Storage 使用唯一物件路徑與建立前置條件。Firestore 交易只涵蓋來源事實及中繼資料。清理前必須證明沒有已提交的固定版次引用，也沒有仍可能提交的寫入。禁止依時間或目前檔頭單獨判定孤兒。[整合案例](../../tests/e2e/e2e-information.spec.ts)比對實際儲存清冊及舊版位元組。

擷取前逐檔解析授權版次，驗大小、SHA-256 與 PDF 檔頭。Information 在預檢、每次辨識前及回傳前重驗同一歸屬世代與寫權。[擷取 Adapter](../../src/contexts/engagement/adapters/outbound/integrations/integrations-work-item-extraction.server.ts)處理期限、完整性、模型欄位及安全錯誤映射。每檔最多 200 列，僅供預覽，待使用者確認後由 Repository 提交分支。

[提取工項](../../src/contexts/operations/contracts/resource-file-extract-work-items.contract.ts)每檔上限 4 MiB，模型每檔 150 秒、全批 240 秒。區分版次查詢失敗、物件不存在、儲存服務拒絕與串流不完整。辨識錯誤只回分類及選取位置，介面標示檔名與版次。失敗不自動重送或部分寫入。

<a id="ports-9"></a>

### 知識條目

既有 `POST /api/knowledge/entries` 保留 `knowledge.knowledgeEntry.*` 的 read、draft、verify、publish、withdraw 五個 Operation ID。`operateKnowledgeEntry` 在同一 UnitOfWork 讀取來源權限、歸屬世代、條目與證據。Bootstrap 注入 Repository 查詢、File 版次查詢與交易執行器。實體集合沿用 `knowledgeEntries`，文件鍵與儲存欄位不變。可見結果與草稿重送均須重驗固定證據。證據失效使讀取不可見、建稿與驗證或發布失敗。具管理資格者仍可依現行版次撤回已發布主張。撤回只改條目狀態，保留檔案與歷史證據。[授權與回應測試](../../tests/properties/properties-knowledge.test.ts)

<a id="domain-rules"></a>

## Resource · Input decisions

### Classify the input and its use

- **MUST** Use the [resource model](resource.model.md#model) to identify the category of input and then the decision about it. Trace demand, availability, commitment, usage and evidence separately within Human, Financial, Information, Intangible and Physical.
- **MUST** Distinguish capacity from remaining availability, allocation from commitment, use from consumption, and evidence of use from approval or settlement. Identify the person, amount, revision, entitlement or item involved and its applicable unit, period and version.
- **MUST NOT** Impose one Activity state machine or a common arithmetic balance on all five categories. Referencing a revision need not consume it. Observing participation cannot by itself establish payable time.
- **SHOULD** Describe the effect of reservation, release, expiry and reversal only where the input supports them.

### Decisions by input category

- **MUST** Admit Human capacity only with a schedulable subject, unit, period, competing demand and release evidence. [Workforce](workforce.model.md#model) decides observed attendance, movement, breaks and corrections. A roster or clock event alone creates no commitment.
- **MUST NOT** Infer a deductible break from an unassigned interval or treat elapsed time, a schedule or a checkout estimate as a determination of working time, overtime or pay.
- **MUST** For Financial, distinguish budget capacity, allocation, expense approval, disbursement and ledger posting. Check amount, unit, applicable generation and original transaction when reversing a posting. Preserve the rate and version used for a reproducible estimate.
- **MUST** For Physical, identify the item or quantity, scope and period that competing claims share. Validate the equipment snapshot and conflicting commitments together. Keep custody transfers distinct from consumption.
- **MUST** For Information, distinguish an asset, immutable revision, reference and publication decision. For inference, Channel requires a bounded entitlement or budget and evidence of reservation, settlement or release. [Channel](channel.model.md#model) governs conversation sources and confirmation. If a confirmed result becomes a separately governed document, retain its provenance and identify the new asset's revision and disclosure authority.
- **MUST NOT** Promote a candidate, citation, summary or cached answer into an approved fact or let a derived copy bypass source withdrawal.
- **SHOULD** Probe each affected category with a competing or invalidated input. Examples include interleaved movement and breaks, two debits against the last available unit, overlapping equipment reservations, a pinned revision after an edit and a revoked message during summary generation.

### Verify transfers

- **MUST** Name the source fact, destination decision and commitment that survives a handover. Verify that an independent refusal of settlement preserves accepted usage. For a jointly required debit and credit, verify that a rejected credit leaves no debit. Test replay against the same identity, units and versions.
- **MUST NOT** Infer compensation from a points suggestion, file disclosure from custody, or permission to adopt a group message from its collection.

### L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Preserve Financial, Human, Information, Intangible and Physical. Separate capacity, consumption, fixed evidence and rights.
- **MUST NOT** Introduce a second decision in a mapper or read model.

## Financial · Budget and accounting

- **MUST** Use the [model](resource.model.md#domain-financial-model) to distinguish budget commitments, review decisions, and confirmed transactions. Direct posting and replay use the same budget applicability criteria. For redelivery and competing approvals of the same session, verify that only one lawful consumption and posting occurs and that Activity's displayed progress does not change balances.
- **MUST** Use repeated reversals and an incorrect original transaction as counterexamples to verify that allowances cannot be restored twice and established ledger entries cannot be rewritten.
- **MUST** Apply the relevant [budget period](#domain-financial-budget-rules), [claim approval](#domain-financial-expense-claim-rules) or [disbursement](#domain-financial-disbursement-rules) checks to the source decisions.

<a id="domain-financial-budget-rules"></a>

## Budgets

- **MUST** Verify the budget period to which an expense belongs.

<a id="domain-financial-disbursement-rules"></a>

## Disbursement intent

- **MUST** Distinguish payment intent from proof of actual payment.

<a id="domain-financial-expense-claim-rules"></a>

## Expense claims

- **MUST** Check whether a draft awaiting supplementary evidence can enter approval.

<a id="domain-financial-governance"></a>

## Finance

現行子域「費用核銷與結算」首批涵蓋組織費用申請與獨立人工核銷。

[Resource.Financial](resource.model.md#domain-financial-model) 統一維護財務與 Points 的模型、用例、Operation 契約及原集合；每個帳本僅接受企業發行者。Points 為 Financial 內唯一帳本模組。

### Points-first financial governance

- **MUST** Express new internal allocations, claims and rewards in positive safe-integer Points; preserve published original-currency claims and exact minor units without conversion. Separate financial intent, capacity, confirmed transactions and balances.
- **MUST** Identify issuer, budget-bearing resource, holder, Actor, ownership and affiliation generations separately. Allocation does not transfer ownership, create Points or grant eligibility.
- **MUST** Conserve parent/child capacity; reject over-allocation, overspending and reclaim/reduction below outstanding commitments or consumption. Never charge the same capacity twice.
- **MUST** Bind immutable intent identity, exact amount, scope, beneficiary and fixed evidence; revalidate source authorization, generations, evidence, deduplication, retention and decision eligibility in the original transaction.
- **MUST** Commit required budget consumption, decision and resulting Points transaction together; keep the structured reference to the confirmed transaction. Restore only the explicitly adopted amount to its original allocation exactly once on reversal.
- **MUST NOT** Activate unresolved budget applicability, approval, reservation, restoration, expiry, exchange or settlement policy. Never mark claims paid from chat confirmation or requests.
- **MUST** Validate original-currency amounts and independent review, approval replay and authorized summaries; aggregate exact minor units by currency.
- **SHOULD** Verify organization-member submission in an Organization Repository and approval by another valid direct Owner; validate fixed receipt revisions through Resource.Information.
- **SHOULD NOT** Introduce exchange or settlement before reconciliation and retention are defined.
- **MAY** Read approved claim summaries when review policy is explicit and current permissions pass.
- **MUST** For [checkout review](resource.model.md#domain-financial-model-13), treat completed sessions as evidence only; deduplicate by session, pin both generations, authorized budget rate and estimate at creation. Never accept an Activity rate or reprice; issuance requires independent authorization and exact positive amount.

### Points ledger

- **MUST** Use Enterprise as new issuer; organizations issue only with current affiliation generation, explicit delegation, valid Owner eligibility and their own roster.
- **MUST** Use enterpriseId + userId as the consistency boundary; verify Account, IAM, delegation, holder, balance, receipt and original transaction in one transaction. Append immutable entries and atomically update balance; paginate by account sequence. An organization can distribute points only under an active enterprise authorization.
- **MUST NOT** Modify/delete established transactions, mix enterprises, trust client balances, or disclose other holders' enterprise balances and cross-organization transactions to delegated organizations.
- **MUST** Verify full reversals, replay, conflicts, nonnegative safe integers, revocation, reaffiliation and pagination.
- **MUST NOT** Infer currency, wages, presence, participation, work completion or fulfillment from Points.
- **MUST** Use the sole ledger for issued balances and transactions; budget or approval does not replace ledger authorization or grant inspection rights. Budget-governed movements require the admitted operation, structured business-intent identity and receipt; apply activated constraints to direct calls and replay, not caller assertions.
- **MUST NOT** Add parallel ledgers, cash conversion, organization wallets or transfer semantics to represent allocations; retain the active issuer/holder model.

## Points accounts

- **MUST** Recalculate the balance after reversal from the ledger.

## Points authorization

- **MUST** Verify operation eligibility across programs.

<a id="domain-financial-points-ports"></a>

## Points 操作與驗收

| Operation                | Actor / Resource                                   | 結果                                                                                                                                               |
| ------------------------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| points.program.create    | 有效 Enterprise Owner／企業                        | 唯一計畫；同名稱重送成功                                                                                                                           |
| points.authorization.set | 有效 Enterprise Owner／當前旗下 Organization       | 依 expectedVersion 與歸附世代授權或撤銷發放                                                                                                        |
| points.account.list      | 本人                                               | 當前企業及已持有的歷史企業帳戶                                                                                                                     |
| points.account.read      | 本人、有效企業 Owner，或授權組織 Owner／自己的成員 | 本人與企業 Owner 查餘額及 50 筆交易；委派對他人僅顯示發放資格。balanceOnly 僅限本人指定企業，不接受組織與游標，回傳已確認餘額，未啟用計畫時為 null |

Points 交易 （points.transaction.grant）→ 企業 Owner 或受委派組織 Owner 向有效成員發放；企業 Owner 或受委派組織 Owner 向有效成員發放 → 同企業正 Delta，委派回執隱藏他人餘額；Points 交易 （points.transaction.deduct）→ 企業 Owner 對有效成員扣除，負 Delta 且不得透支；Points 交易 （points.transaction.reverse）→ 企業 Owner 對有效成員原交易一次完整沖銷。

入口：[RPC](../../src/contexts/operations/adapters/inbound/functions/resource/financial/points/points.functions.ts) · [Composition](../../src/bootstrap/operations/points/points-main.server.ts) · [Store](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-points.server.ts) · [頁面](../../src/interfaces/app/pages/resource/financial/points/resource-points.route.tsx)。

驗證整數、來源重送及沖銷。 驗證跨組織累積、分權、重送、並行扣除、撤銷、重新歸附及歷史隔離。 驗證建立、授權、發放、扣除及沖銷後重讀。交付依實際驗收。

計畫、帳戶、委派與交易回執皆受[帳本身分](resource.model.md#domain-financial-points-model)約束。來源錯配沿用 conflict，無效委派不授予資格。

[PointsDependencies](../../src/contexts/operations/ports/outbound/resource-points-dependencies.out-port.ts) 是消費方所需的技術中立能力；[operatePoints](../../src/contexts/operations/application/resource-operate-points.command.ts) 在 [UnitOfWork](../../src/core/transaction/transaction-unit-of-work.core.ts) 回呼內完成來源資格及帳本操作。所有 Port 必須加入同一作用域，append 不得獨立提交；重試沿用相同意圖及時間，每次嘗試重新取得來源事實。另有 驗證可替換 Port；隔離整合案例驗證原子回滾、重送、作用域失效及單／多帳戶並行，不代表正式負載上限。

Finance 具名共同交易由 executeFinancialPoints 在既有作用域內驗證 Points 資格及提交；同次發放嘗試只查核一次根預算，交易重試重新查核。來源根預算查詢及 readFinancialPointsReceipt 只披露必要事實。

Finance 交易的 financeIntentId 接受既有 UUID 或來源固定的 64 位十六進位識別。直接異動的 requestId 仍限定 UUID。Points 不解讀活動或審核狀態。

## Points programs

- **MUST** Verify the applicability scope of different programs.

## Points transactions

- **MUST** Have every ledger Adapter reuse the deduplication identity defined by the [transaction model](../../src/contexts/operations/domain/resource-financial-points-transaction.entity.ts). Verify the original transaction and balance on replay of a reversal request.

<a id="domain-financial-ports"></a>

## Finance 操作與 Port

核對當前組織與來源資格 → 組織費用申報；組織費用申報 （submit）→ 具完整來源讀權的組織成員；組織費用申報 （approve 或 reject）→ 同組織另一位直接 Owner 獨立人工核銷；組織費用申報 （read）→ 申請人或有效 Owner；申請人或有效 Owner → Tools 清單與單筆共用 Finance 資格及固定收據查核。

費用交易 Store 與同一交易中可重讀的 Resource.Information File Revision。Bootstrap 組裝來源 Adapter，由 Repository 與 IAM 在同一交易提供來源權限與所有者資格。Finance 的具名應用契約將其轉成費用申請及核銷資格，供 HTTP、直接 Tools 與群聊草稿共用。

[庫內費用用例](../../src/contexts/operations/application/resource-repository-expenses.service.ts)先核對歸屬再以目前世代綁定 Store。[資格判斷](../../src/contexts/operations/application/resource-expense-claim-access.service.ts)與[清單投影](../../src/contexts/operations/application/resource-read-expense-claims.query.ts)共用單筆揭露規則。[核准費用彙總](resource.model.md#domain-financial-model-6)逐筆依同一資格重讀。

[個人費用總覽](../../src/contexts/operations/application/resource-read-personal-expenses.query.ts)從同一次交易讀取本人會員資格、草稿與申報，並在 Application 篩選付款組織。[費用 Adapter](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-user-expense.server.ts) 與收據寫入共用有效的 TransactionScope。

### 預算入口

預算及財務意圖共用[資源路徑與世代欄位](../../src/contexts/operations/contracts/resource-budget-scope.schema.ts)。[BudgetStore](../../src/contexts/operations/ports/outbound/resource-budget-dependencies.out-port.ts) 讀取單筆及列出子層時都必須傳入完整的 BudgetIdentity。企業根預算的兩個世代皆為 0。組織預算只固定歸附世代，儲存庫預算另固定所有權世代。[儲存鍵](../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-budget-key.server.ts)依序編碼企業、組織、儲存庫、歸附世代及所有權世代。缺少的組織或儲存庫以 `null` 表示，預算文件、子層查詢、費率回執與財務意圖沿用相同編碼。

| Operation                                   | 意圖                                                  |
| ------------------------------------------- | ----------------------------------------------------- |
| finance.budget.create                       | 企業根預算建立                                        |
| finance.budget.read                         | 單一授權範圍及可用容量                                |
| finance.budget.setCheckoutRate              | 具庫完整讀權的組織直接 Owner 設定或停用該庫的簽退費率 |
| finance.budget.adjust                       | 企業根容量調整                                        |
| finance.allocation.allocate                 | 父子原子撥配                                          |
| finance.allocation.reclaim                  | 父子原子收回                                          |
| finance.allocation.list                     | 原父層的現行及歷史直接撥配分頁                        |
| finance.allocation.readHistorical / recover | 原父層讀取及回收凍結額度                              |

[RPC](../../src/contexts/operations/adapters/inbound/functions/resource/financial/budget/budget.functions.ts) · [契約](../../src/contexts/operations/contracts/resource-budget-budget.contract.ts) · [用例](../../src/contexts/operations/application/resource-operate-budget.command.ts) · [Port](../../src/contexts/operations/ports/outbound/resource-budget-dependencies.out-port.ts)。正式生效依章程及發布驗收。

### 財務意圖入口

| Operation                                   | 意圖                                           |
| ------------------------------------------- | ---------------------------------------------- |
| finance.request.submit / read / list        | 本人提交、依當前資格查閱                       |
| finance.request.approve / reject / withdraw | 具名獨立審核或本人撤回                         |
| finance.request.history                     | 本人歷史，僅本人財務投影；可依原意圖撤回及核對 |
| finance.reward.recipients                   | 已授權管理範圍內分頁名冊選擇，不授予發放資格   |
| finance.reward.grant                        | 指定預算發放獎勵                               |
| finance.disbursement.reconcile              | 依來源授權核對原始及沖銷回執，不披露餘額       |
| finance.disbursement.reverse                | 合法原交易沖銷及返還原消耗                     |

建立請款與直接獎勵時，從授權範圍的 list 或 recipients 取得 affiliationVersion 及 ownerGeneration，隨意圖固定傳入。無對應層級用 0。缺少世代的舊用戶端須重新載入後選定範圍，世代不符回傳衝突，不得自動改用新預算。

[簽退審核](#domain-financial-governance) 由 `finance-checkout` 將 Repository 的公開事件交給[簽退接收用例](../../src/contexts/operations/application/resource-receive-checkout.handler.ts)，待審建立與投遞確認同交易。既有 list / read 回傳 checkout 的場次區間，history 不帶區間。approve 僅對 checkout 要求 amount，一般請款不得改量。駁回沿用 reject，沖銷沿用 reverse。送審與直接獎勵仍只接受 UUID。

### 撥付、交易與重送

[撥付用例](../../src/contexts/operations/application/resource-operate-disbursement.command.ts)在同一筆交易重讀主體、組織隸屬、庫的所有權世代、預算及意圖。直接獎勵建立新紀錄，批准更新既有版本。兩者都經同一個過帳步驟。先判斷可用額度，再委託 Points 暫存帳戶與不可變交易，最後寫入預算及帶有交易識別的撥付。任一寫入拋錯都應中止整筆提交。簽退接收端只能讀預算與查建意圖，不能過帳。一般費用核銷的核准不觸發這條發點路徑。

[獨立審查及重送判定](../../src/contexts/operations/domain/resource-financial-disbursement.entity.ts)要求待審清單與命令對提交人、受益人採相同排除規則。已授權且同世代的申請重送須比對原申請人、受益人、種類、金額、原因及固定憑證，回傳原紀錄當下的狀態。不同意圖不得用原鍵重新發點。結果未知時，介面保留原始變數供使用者重送，禁止自動換鍵。撥付寫入成功或回應不明時重查本人撥付投影，可能過帳時再由工作區協調預算、點數查詢刷新。

[RES-RCP-01](../oracles/resource/receipt.md) 保護已授權的指定交易投影。核對發行者及持有人後，交易識別、組織及財務意圖必須符合。沖銷需證明原授予額相符，補償交易必須使用不同識別、明確指回原交易、且數量等額反向。失敗不得返還預算。舊收據按原識別讀取，不以現行帳戶餘額推算。

[交易競爭與失敗注入](../../tests/e2e/e2e-financial-settlement.spec.ts) 使用模擬身分及場域事實，驗證 Firestore 交易與帳本。另見[瀏覽器遺失回應](../../tests/e2e/e2e-finance-replay.spec.ts)與[核銷及容量性質](../../tests/properties/properties-financial.test.ts)。

[費率設定](../../src/contexts/operations/contracts/resource-budget-budget.contract.ts) 帶入當前庫預算版本、歸附與歸屬世代、requestId 和 rate（points、intervalMinutes，或 null 停用）。相同操作者與意圖重送回傳原版本，不同意圖或過期版本衝突。只有當前預算 read 回傳 checkoutRate，父層清單及歷史回收不揭露。簽退案件 read / list 包含固定試算，history 不含費率明細。

- Disbursement list 的 pendingOnly 以組織為界，可指定單庫。以實體頁續查，過濾後空頁仍可能有下一頁。單庫一般 list 的 summary 只提供管理者當代庫簽退統計。
- history 可用 checkoutIds 查本人 1 至 50 個場次，或用 recentDecisions 查最近 10 筆已決簽退，兩者與分頁游標互斥。均不含位置與費率。僅本人指定 checkoutIds 並要求 includeSuggestion 可取得待審案件的固定建議點數，未設定則省略，溢位為 null。
- Budget read 的 rateHistory 限當代庫預算，按版本倒序讀取最近 10 筆具結構化異動的收據。舊收據不回填。

## Information · Revisions and knowledge

- **MUST** Use the [model](resource.model.md#domain-information-model) to determine file revisions and knowledge publication. Verify that existing Issue references retain their original revision when the source advances, and that revocation or withdrawal stops disclosure of the corresponding content.
- **MUST** Verify separately in detail and list reads that a file may be retained while its knowledge entry is withdrawn, and that an operation may be visible while its fixed revision is unreadable. When the source is missing, do not reconstruct restricted content from Activity snapshots.
- **MUST** Apply [file revision](#domain-information-file-rules) checks to fixed references and [knowledge withdrawal](#domain-information-knowledge-entry-rules) checks to reader visibility.

<a id="domain-information-file-rules"></a>

## File revisions

- **MUST** Confirm that fixed references still point to the original revision after updating a file.

<a id="domain-information-knowledge-entry-rules"></a>

## Knowledge entries

- **MUST** Recheck what content is visible to readers after withdrawal.

## Physical · Stock and custody

- **MUST** Use the [model](resource.model.md#domain-physical-model) to verify individual item uniqueness, quantity-batch balances, and conservation during transfers between locations. Use unrecognized inventory actions and per-item quantities in individual-item batches to verify consistency between writes and history. Custody transfers do not change ownership, and operation references cannot prove that items have been issued for use.
- **MUST** Verify that stale versions do not overwrite newer inventory changes, conflicting time slots cannot form exclusive commitments, and an unresolved adjacent-slot policy cannot be activated by Activity or booking proposals.
