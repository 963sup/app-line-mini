# Finance 領域模型

## expense-claim

Expense Claim 由組織、Repository 與 ID 定位。原幣及正的安全整數最小單位組成金額值，首批 TWD、USD、JPY。收據以同庫 File ID 及固定 Revision ID 引用。

待核銷可按版次一次核准或拒絕，原額及收據固定。提交、讀取或核准重查收據；已失效的收據可由有權審核人拒絕以結案。封存庫禁止變更。

Conversation 持有群聊確認與來源資料。Finance 持有待補證據草稿與正式申報，Content 持有固定收據版次，Contract 持有合約價金與履約事實。結算、換匯、總帳、保存協議及更正流程待另案。

[實作](domain/expense-claim/expense-claim.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

Finance 從當前來源快照判斷組織資格，並固定申請的 Repository 歸屬世代。相同來源收據可被不同命令引用，各命令只在自己的核銷範圍建立事實。

## 待補證據草稿

群聊報帳保留原始金額字串、幣別與描述。人工確認只建立待補證據草稿，正式申報須提交固定收據版本並通過現有 Finance 規則。確認主體僅供查閱限制，未推定為原申請人。[程式入口](application/commands/expense-claim/manage-expense-draft.ts)

申報人從同庫選擇 File ID 與 Revision ID。Finance 在同一交易重驗來源與歸屬、查核收據、移除草稿並建立待核銷案件。案件保留來源版本、原幣與原始金額字串，並按既有契約保存確切整數最小單位。收據仍有效時，同版重送沿用案件。另一版收據回傳衝突。獨立核銷沿用 Finance 公開操作。來源撤回或固定收據失效時，群聊 Tools 停止披露該列，正式申報保留在原組織。

直接申報使用者可在送出前調整表單，選定同庫固定收據後採用既有申報操作。正式案件沿用固定原幣、原額與收據規則，群聊採納之正式案件也進入同一核銷清單。

已具名的核准費用彙總 `summarize` 接受至多 30 筆明確申報引用，逐筆沿用單筆讀取的組織成員、來源完全讀權、申報人或核銷者資格及固定收據查核。只統計仍可讀的核准申報，依原幣回傳件數與十進位最小貨幣單位字串。彙總涵蓋提供的引用。

## budget（候選）

Budget 以 enterpriseId、可選 organizationId、可選 repositoryId 的結構化路徑唯一定位，固定歸附與庫所有權世代。capacity、allocated（尚未收回的直接子層額度，包含其已花費部分）、consumed（本層直接消耗）均為非負安全整數，available = capacity - allocated - consumed 不得為負。撥配與收回在同一交易更新父 allocated 和子 capacity；根調整不得低於既有義務。每次異動按企業及 requestId 保存不可變回執，核對 Actor、完整意圖、版本與世代；重送回原回執而非重複異動。當前版本需重新讀取。沒有週期、自動到期、錢包、匯率或預留；consumed 暫無寫入操作。
