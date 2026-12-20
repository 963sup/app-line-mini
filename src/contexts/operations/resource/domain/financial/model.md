# Financial · 財務領域模型

財務資源是作業可依治理政策使用的預算、額度與資金。Resource.Financial 是財務領域模型、規則及具名用例的唯一實作位置。Bootstrap 綁定原 Finance、Points 授權、交易與資料介面；Financial 內部 Points 模組負責唯一帳本。以下描述營運投入的規則與來源分工。

| 領域概念        | 業務事實                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------ |
| 預算            | 指定作用域與世代的容量、已撥配與已消耗額度，由 Resource 所有的原 Finance 集合保存；[預算模型](#budget)決定。 |
| 撥配 Allocation | 作業取得的額度承諾。可用額度依 Finance 的預算與消耗事實查核，撥配本身不能證明已支付。                        |
| 財務意圖        | 作業提出的請款或直接獎勵，具備用途、數量、受益人及來源證據。裁決依[財務意圖模型](#disbursement)。            |
| 交易            | 已確認的點數移動與餘額變更，歸 Financial 的 [Points 帳本](points/model.md)。                                 |

Repository 保存作業意圖及來源結果的引用。預算額度、財務核准與已確認交易各自有證據；需要共同成功時，依來源契約共同提交。其他資金或付款能力依原來源政策判定。

## 財務能力範圍

以下為營運分析順序，實際核准與交易邊界依來源契約。Resource 不另建帳本。

| 階段                             | 關注的事實                                           |
| -------------------------------- | ---------------------------------------------------- |
| Funding、Budgeting               | 資金來源與注資、有限預算的設定與調整                 |
| Availability、Allocation         | 可用餘額、撥配與預留                                 |
| Authorization、Disbursement      | 支出用途、申請與審核、請款、支付或獎勵               |
| Settlement、Costing、Utilization | 交易確認與對帳、成本歸屬與計算、預算執行率及剩餘額度 |

注資、一般支付、結算與成本分析僅列為待確認需求。

## 容量與對帳邊界

- Finance （已驗證預算）→ Financial 容量摘要；Finance （意圖與具名交易識別）→ Points 授權查帳；Points 授權查帳 （已核對持有人與發行者）→ Financial 收據投影。
- Financial 收據投影 → Financial 金額與沖銷核對；Finance （核定金額與交易引用）→ Financial 金額與沖銷核對；Financial 金額與沖銷核對 （比對結果）→ Finance。

可用額度 = capacity − allocated − consumed。帳戶餘額與可用額度各自查詢。虛擬點數與原幣金額分開核對。[驗收規格](../../README.md#spec-財務容量與交易證據)

## 模型、用例與來源交易

| 語意                                               | 權威純模型                             | 來源交易                       |
| -------------------------------------------------- | -------------------------------------- | ------------------------------ |
| 容量與摘要                                         | [capacity.ts](../../../domain/resource-financial-capacity.model.ts)             | Finance 預算查詢               |
| 預算識別、世代、撥配、耗用、費率                   | [budget.ts](../../../domain/resource-financial-budget.model.ts)                 | Finance 預算及支用交易         |
| 財務意圖、裁決／撤回／沖銷規劃、核定金額、簽退試算 | [disbursement.ts](../../../domain/resource-financial-disbursement.model.ts)     | Finance 審核與 Points 共同提交 |
| 原幣金額與精度                                     | [expense-amount.ts](../../../domain/resource-financial-expense-amount.model.ts) | Finance 原幣核銷               |
| 費用提交、重送、獨立審核及原幣彙總                 | [expense-claim.ts](../../../domain/resource-financial-expense-claim.model.ts)   | Finance 費用來源               |
| 待補證據草稿及轉正                                 | [expense-draft.ts](../../../domain/resource-financial-expense-draft.model.ts)   | Finance 草稿與核銷來源         |
| 確認交易與沖銷對帳                                 | [receipt.ts](../../../domain/resource-financial-receipt.model.ts)               | Points 授權查帳，Finance 對帳  |

[預算用例](../../../application/resource-operate-budget.command.ts)先查來源資格、世代及重送收據，再由 [planBudgetChange](../../../domain/resource-financial-budget.model.ts) 判定各命令的預期版次、父子容量與費率轉移。首次撥配的子預算從第一版開始，父子與收據共同提交。父子預算的撥配與消耗不可重複扣減；原始世代及版次須一致，費率試算不能授權發放。原幣與 Points 不隱式換算。來源用例維持 [Finance 規則與交易](ports.md) 及 [Points 帳本](points/ports.md)，不建立 Resource 平行帳本。

[預算純驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/budget.test.ts) · [費用純驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/expense-claim.test.ts) · [容量及對帳 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/financial.test.ts)。

## expense-claim

- Expense Claim （庫內）→ 組織、Repository、歸屬世代與 ID；組織、Repository、歸屬世代與 ID → 同庫 File ID 與固定 Revision ID；Expense Claim （個人）→ 提交者與 ID。
- 提交者與 ID → 個人檔案固定版次；同庫 File ID 與固定 Revision ID → 保存原幣與正的安全整數最小單位；個人檔案固定版次 → 保存原幣與正的安全整數最小單位。

表單與草稿最多九位整數 （TWD 或 USD）→ 小數最多兩位；表單與草稿最多九位整數 （JPY）→ 只接受整數；直接申報 API → 沿用最小單位整數契約；顯示金額 → 保留全部有效位數。

[原幣與正的安全整數最小單位](../../../domain/resource-financial-expense-amount.model.ts)

可讀清單的 canReview 僅限待核銷、另一位有權 Owner、庫未封存且版次可安全遞增。核准或拒絕即結案，固定原額與收據。提交、讀取、核准均重查收據，失效仍可由有權審核人拒絕。封存庫禁止變更。

Content 持有群聊確認與來源資料。Finance 持有待補證據草稿與正式申報，Resource.Information 持有固定收據版次。結算、換匯、總帳、保存協議及更正流程待另案。

[實作](../../../domain/resource-financial-expense-claim.model.ts) · [集合清冊](../../firestore-collections.json) · [Port](ports.md)

Resource.Financial 從當前來源快照判斷組織資格，並固定申請的 Repository 歸屬世代。相同來源收據可被不同命令引用，各命令只在自己的核銷範圍建立事實。

## 待補證據草稿

群聊報帳保留原始金額字串、幣別與描述。採納和正式申報共用非空、最多 512 個 UTF-16 單位的描述限制。超限保留待確認來源，不截斷或建立草稿。人工確認只建立待補證據草稿，正式申報須提交固定收據版本並通過現有 Finance 規則。確認主體僅供查閱限制，未推定為原申請人。[程式入口](../../../application/resource-manage-conversation-expense.command.ts)

申報人從同庫選擇 File ID 與 Revision ID。Resource.Financial 在原 Finance 交易重驗來源與歸屬、查核收據、移除草稿並建立待核銷案件。案件保留來源版本、原幣與原始金額字串，並按既有契約保存確切整數最小單位。收據仍有效時，同版重送沿用案件。另一版收據回傳衝突。獨立核銷沿用 Finance 公開操作。來源撤回或固定收據失效時，群聊 Tools 停止披露該列，正式申報保留在原組織。

[個人草稿](../../../application/resource-manage-personal-expense.command.ts)編輯與附收據先核對提交者、ID 與版次。送出後保留原草稿版次，重送須同提交者、同 ID、同承擔組織且同草稿版次。缺少原始版次的既有申報只供查閱與審核，重送回傳衝突。

直接申報使用者可在送出前調整表單，選定同庫固定收據後採用既有申報操作。正式案件沿用固定原幣、原額與收據規則，群聊採納之正式案件也進入同一核銷清單。

## 核准費用彙總

[核准費用彙總](../../../application/resource-summarize-approved-claims.query.ts) `summarize` 接受至多 30 筆明確申報引用，逐筆沿用單筆讀取的組織成員、來源完全讀權、申報人或核銷者資格及固定收據查核。只統計仍可讀的核准申報，依原幣回傳件數與十進位最小貨幣單位字串。彙總涵蓋提供的引用。

## budget

[BudgetScope](../../../domain/resource-financial-budget.model.ts) = enterpriseId + 選填 organizationId + 選填 repositoryId。BudgetIdentity 加上歸附及庫所有權世代，唯一定位預算。

- capacity、allocated（未收回的直接子層額度，含已花費）、consumed（本層直接消耗）均為非負安全整數。`available = capacity - allocated - consumed ≥ 0`。
- 撥配、收回、歷史回收同時更新父 allocated 與子 capacity，按企業及 requestId 存不可變回執。歷史額度依原父層 Owner 資格讀取及回收，已消耗或仍分配部分不可回收。新世代另建。

由子層推導父層，庫保留原歸附世代，組織上接企業根。缺組織時歸附世代為 0，缺庫時歸屬世代為 0。父 allocated ≥ 任一直接子層完整 capacity（含消耗、再撥配）。來源不一致拒絕撥配或回收。設定或停用費率須有有效預算。

Repository 預算可附帶 Checkout Rate，版次取自設定成功時的預算版本。設定與回執共同提交，不動父層或已消耗額度。後續撥配、發點及沖銷保留費率版次。停用移除現行設定，歷史案件保留快照。新歸屬世代不繼承原設定。

## disbursement

請款與直接獎勵以企業 + UUID 識別，固定預算路徑與世代、受益人、數量、用途、申請人及請款的同庫固定收據。

初始 → pending: Request；初始 → executed: Reward；pending → executed: 批准；pending → rejected；pending → withdrawn；executed → reversed: 完整沖銷。

executed 必有 Points 交易 ID。reversed 保留原 ID、沖銷 ID、原因及操作者。Finance 不存 Points 餘額或交易副本。批准、獎勵、沖銷原子更新 Budget、Finance 意圖與 Points 來源帳本，拒絕或儲存失敗不部分提交。回執與意圖須符合查詢識別。沖銷前依對帳規則驗原發放交易識別、種類、點數及版本可遞增性，不符不得扣點或返還預算。授權、重送與證據依章程。

普通撥配與回收須核對原預算歸附／所有權世代及父子版本。本人歷史僅投影既有意圖，不複製帳本。原申請人失去來源資格後仍可撤回未執行意圖。

Checkout Review 沿用 Disbursement，以企業與全域唯一的場次雜湊識別，和客戶端 UUID 分離。固定受益人、來源世代及觀測區間。pending → rejected 保留未核定狀態，pending → executed 固定核定數量與交易，executed → reversed 保留原始核定值。重送須匹配決策者、數量與原版本，已結案不能重開。區間只提供觀測時間。[試算](../../../domain/resource-financial-disbursement.model.ts)以整數計算完整段數乘每段點數，無設定時省略 estimate，未滿一段為 0，超出安全整數為 null。三者都不自動核准。

費率異動沿用 BudgetReceipt，記錄操作者、版本、時間、來源世代與費率，null 表示停用。重送不新增異動。簽退統計依相同庫預算世代跨頁統計 pending、executed、rejected、reversed，淨發點只加總 executed。

## 原幣核銷與來源

當前組織與來源資格皆有效？ （否）→ 停止處理；當前組織與來源資格皆有效？ （是）→ 操作；操作 （提交）→ 組織成員且具完整來源讀權；操作 （核准或拒絕）→ 同組織另一位直接 Owner；操作 （讀取）→ 申請人或有效 Owner。

個人草稿與申報進度歸 User，持續由本人查閱。正式申報須明確選擇目前具成員資格的費用承擔組織，沿用其獨立審核資格。Finance 固定原幣、金額、承擔方與收據版次後，在同一交易將草稿轉為正式案件。

群聊報帳是 Conversation 投影，Resource.Information 持有固定收據版次。結算、換匯、總帳、保存協議及更正流程待另案。

[模型](model.md) · [Port](ports.md) · [集合清冊](../../firestore-collections.json) · [職責移交](../../../../responsibility-transfer.md)

Finance 提供[核准費用彙總](model.md#核准費用彙總)，依原幣分列查詢者目前仍可讀的核准案件。

## 擴展與生效條件

尚未核定的成本歸屬、幣別擴展、收據保存、核銷更正、實付證據與結算責任不從現有申請或核准推定。實付必須另有具名責任人及證據；團隊或庫讀權不授予財務明細資格。

## Points First 財務治理

Enterprise、Organization、Organization Repository 為預算承擔範圍；User 仍是 Points 唯一新持有主體。建立企業根預算明確啟用該企業新增發放的預算治理；沒有根預算的企業維持既有直接發放。預算不代表積分發行、貨幣或支付。直接扣除及原有非 Finance 交易沖銷仍按 Points 政策，不返還任何預算；不得以直接沖銷扣除交易來繞過發放限制（原扣除的精確反向更正不是獎勵發放）。

企業有效直接 Owner 管理根與組織撥配；組織有效直接 Owner 且具來源完整讀權者管理其 Repository 撥配。企業 Owner 可讀當前組織額度但不因此取得庫內財務明細權。現行歸附與 Repository 歸屬世代必須一致；封存不接受新支出或撥配。額度以歸附及所有權世代定位，新歸屬另建預算，舊額度保持歷史。原父層有效 Owner 可明確讀取及收回已凍結額度（組織離開或重新歸附後由原企業 Owner 處理歷史子層），只能返還未分配且未消耗的額度，不披露原庫內容。父層可分頁列出自己撥配的當前及歷史額度，含原世代與本層直接消耗；不推定整個企業的支出總額。已消耗與未結子層額度保留。封存時亦可回收未使用額度。

Repository 在籍組織成員且具來源完整讀權可提交本人 Points 請款，固定同庫 File Revision、數量與用途；待審不預留額度。本人可撤回，另一名有效組織 Owner 可拒絕，核准還須滿足當前 Points 發放資格與同庫證據、足夠預算；核准、預算消耗和發放共同提交。組織、儲存庫的預算型直接獎勵由有效組織 Owner 操作，企業根由企業 Owner 操作，皆須符合 Points 的成員及發放資格。新請款與獎勵必須在交易內比對操作者選定的歸附及所有權世代，包含首次執行及尚未成立的重試。獎勵不推定工資、履約或付款，理由必填。

Finance 僅保存財務意圖、預算消耗與原始交易引用。Finance 發放的完整沖銷由具原財務來源資格且有效企業 Owner 執行，需符合原始 Points 交易、現行世代及非負餘額；返還原預算消耗一次，不得返還其他扣除。失敗或拒絕不得留下部分異動。待審、已拒絕、已撤回、已執行、已沖銷明確區分。既有原幣、歷史積分與公開契約保留，不換算、不遷移。無週期、自動到期、預留、兌換、現金支付或 Project 重複預算。上述政策由明確建立根預算啟用；發布須通過當前候選的完整回歸門檻，不進行自動啟用或遷移。

### 歷史與操作選擇

本人可分頁查看自己的財務意圖（包括已退出或移轉的來源），只回傳本人狀態、數量、用途、原始範圍、版次與交易識別，不回傳其他人的財務紀錄、其他操作者或收據內容。原申請人可依固定意圖與版本撤回自己的待審請款，不因離開來源而新增支付或積分異動；核准、發放及沖銷仍要求現行來源及 Points 資格，不允許歷史世代寫入帳本。本人可核對自己的歷史交易，不取得舊來源的內容或管理資格。

來源財務管理者可依已授權的現行範圍分頁選擇名冊成員；名冊不是發放資格，執行仍重驗 Points 授權。下層預算清單同時回傳父層版本；歷史額度回收依選定的原世代與最新版本提交。預算只在現行歸屬世代成立，普通撥配及收回必須匹配操作者選定的歸附與所有權世代。

## 簽退審核

Resource.Financial 在投遞時只為仍屬同一企業歸附及庫世代、未封存、有同世代庫預算且本人仍在籍並具庫完整讀權的簽退建立待審紀錄。無適用預算或資格時結束投遞，不追補。暫時性儲存失敗沿用事件重試。未核定數量以 null 表示，不預留、不視為工時、請款或給付。另一名現行組織直接 Owner 具完整讀權可駁回或核定正安全整數 Points。核准時重驗受益人、來源及 Points 發放資格，沿用原子扣抵、發放及完整沖銷。不自動給付。

### 簽退費率

具完整庫讀權的現行組織直接 Owner 可在未封存的組織庫預算明確設定、修改或停用建議費率。每滿 N 分鐘建議 M 點，兩者皆為正安全整數，未滿一段的餘數捨去。無預設費率。只有費率設定寫入能改變政策，簽到者不能在活動請求指定費率或建議值。

Resource.Financial 首次建立待審案件時固定該交易所見的費率、費率版次與試算結果。延遲投遞適用建案時的政策，重送、調價與停用不重算已建案件。未設定、未滿一段或試算超出安全整數時，由獨立審核者人工核定或駁回。試算不預留預算、不代表工時或應得積分。正數建議亦須明確核准，可調整，保留原試算及實際核定數量。

### 審核與查詢

組織直接 Owner 可在「批准並發點」或駁回操作選定組織，儲存庫留空即跨庫待審。逐庫檢查完整讀權、現行歸附及歸屬世代，排除本人送件與受益案件。操作時依原庫、案件與版本重新授權。儲存庫封存後，審核者仍可駁回待審案，不能核准發點。原申請人仍可撤回自己的待審請款。已執行的交易可依原沖銷條件完整沖銷，仍須同時具備原財務來源管理資格與有效企業 Owner 資格。重送不重複返還額度。

成員在 Activity 查看本人時段的審核進度。通知收件匣的最新結果及 Points 交易的來源連結共用本人財務紀錄。沒有案件時不推定待審或已駁回。即使持有交易收據，讀取原始時段仍須通過 Repository 現行授權。
