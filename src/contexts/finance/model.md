# Finance 領域模型

## expense-claim

Expense Claim 由組織、Repository 與 ID 定位。原幣及正的安全整數最小單位組成金額值，首批 TWD、USD、JPY。收據以同庫 File ID 及固定 Revision ID 引用。

待核銷可按版次一次核准或拒絕，原額及收據固定。提交、讀取或核准重查收據；已失效的收據可由有權審核人拒絕以結案。封存庫禁止變更。

Content 持有群聊確認與來源資料。Finance 持有待補證據草稿與正式申報，Content 持有固定收據版次。結算、換匯、總帳、保存協議及更正流程待另案。

[實作](domain/expense-claim/expense-claim.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

Finance 從當前來源快照判斷組織資格，並固定申請的 Repository 歸屬世代。相同來源收據可被不同命令引用，各命令只在自己的核銷範圍建立事實。

## 待補證據草稿

群聊報帳保留原始金額字串、幣別與描述。人工確認只建立待補證據草稿，正式申報須提交固定收據版本並通過現有 Finance 規則。確認主體僅供查閱限制，未推定為原申請人。[程式入口](application/commands/expense-claim/manage-expense-draft.ts)

申報人從同庫選擇 File ID 與 Revision ID。Finance 在同一交易重驗來源與歸屬、查核收據、移除草稿並建立待核銷案件。案件保留來源版本、原幣與原始金額字串，並按既有契約保存確切整數最小單位。收據仍有效時，同版重送沿用案件。另一版收據回傳衝突。獨立核銷沿用 Finance 公開操作。來源撤回或固定收據失效時，群聊 Tools 停止披露該列，正式申報保留在原組織。

直接申報使用者可在送出前調整表單，選定同庫固定收據後採用既有申報操作。正式案件沿用固定原幣、原額與收據規則，群聊採納之正式案件也進入同一核銷清單。

已具名的核准費用彙總 `summarize` 接受至多 30 筆明確申報引用，逐筆沿用單筆讀取的組織成員、來源完全讀權、申報人或核銷者資格及固定收據查核。只統計仍可讀的核准申報，依原幣回傳件數與十進位最小貨幣單位字串。彙總涵蓋提供的引用。

## budget

Budget 以 enterpriseId、可選 organizationId、可選 repositoryId、當前歸附及庫所有權世代唯一定位。capacity、allocated（尚未收回的直接子層額度，包含其已花費部分）、consumed（本層直接消耗）為非負安全整數，available = capacity - allocated - consumed 不得為負。撥配、收回與歷史回收同時更新父 allocated 和子 capacity，按企業及 requestId 保存不可變回執。歷史額度依原父層 Owner 資格讀取及回收，新世代另建；不能回收已消耗或仍分配的部分。

Repository 預算可附帶 Checkout Rate，版次取自設定成功時的預算版本。設定與回執共同提交，不動父層或已消耗額度。後續撥配、發點及沖銷保留費率版次。停用移除現行設定，歷史案件保留快照。新歸屬世代不繼承原設定。

## disbursement

請款及直接獎勵以企業 + UUID 識別財務意圖；固定預算路徑與世代、受益人、數量、用途、申請人及請款的同庫固定收據。Request 由 pending 進入 executed / rejected / withdrawn；Reward 直接 executed。executed 必有 Points 交易 ID，完整沖銷後為 reversed 且保留原 ID、沖銷 ID、原因及操作者。Finance 不保存 Points 餘額或交易副本。批准、獎勵與沖銷同時變更 Budget、Finance 意圖與 Points 來源帳本；任何拒絕或儲存失敗均不部分提交。授權、重送與證據依章程。

原預算歸附／所有權世代及父子版本是普通撥配與回收的共同前置條件。本人歷史只投影既有財務意圖，不複製帳本；原申請人可在失去來源資格後撤回尚未執行的意圖。

Checkout Review 沿用 Disbursement，以企業與全域唯一的場次雜湊識別，和客戶端 UUID 分離。固定受益人、來源世代及觀測區間。pending → rejected 保留未核定狀態，pending → executed 固定核定數量與交易，executed → reversed 保留原始核定值。重送須匹配決策者、數量與原版本，已結案不能重開。區間只提供觀測時間。[試算](domain/disbursement/disbursement.ts)以整數計算完整段數乘每段點數，無設定時省略 estimate，未滿一段為 0，超出安全整數為 null。三者都不自動核准。

費率異動沿用 BudgetReceipt，記錄操作者、版本、時間、來源世代與費率，null 表示停用。重送不新增異動。簽退統計依相同庫預算世代跨頁統計 pending、executed、rejected、reversed，淨發點只加總 executed。
