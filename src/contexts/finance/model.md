# Finance 領域模型

## expense-claim

Expense Claim 由組織、Repository 與 ID 定位。原幣及正的安全整數最小單位組成金額值，首批 TWD、USD、JPY。收據以同庫 File ID 及固定 Revision ID 引用。

待核銷可按版次一次核准或拒絕，原額及收據固定。提交、讀取或核准重查收據；已失效的收據可由有權審核人拒絕以結案。封存庫禁止變更。

Conversation 持有群聊確認與來源資料。Finance 持有待補證據草稿與正式申報，Repository 持有收據版本，Contract 持有合約價金與履約事實。結算、換匯、總帳、保存協議及更正流程待另案。

[實作](domain/expense-claim/expense-claim.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

Finance 從當前來源快照判斷組織資格，並固定申請的 Repository 歸屬世代。相同來源收據可被不同命令引用，各命令只在自己的核銷範圍建立事實。

## 待補證據草稿

群聊報帳保留原始金額字串、幣別與描述。人工確認只建立待補證據草稿，正式申報須提交固定收據版本並通過現有 Finance 規則。確認主體僅供查閱限制，未推定為原申請人。[程式入口](application/commands/expense-claim/manage-expense-draft.ts)

申報人從同庫選擇 File ID 與 Revision ID。Finance 在同一交易重驗來源與歸屬、查核收據、移除草稿並建立待核銷案件。案件保留來源版本、原幣與原始金額字串，並按既有契約保存確切整數最小單位。收據仍有效時，同版重送沿用案件。另一版收據回傳衝突。獨立核銷沿用 Finance 公開操作。來源撤回或固定收據失效時，群聊 Tools 停止披露該列，正式申報保留在原組織。

直接申報使用者可在送出前調整表單，選定同庫固定收據後採用既有申報操作。正式案件沿用固定原幣、原額與收據規則，群聊採納之正式案件也進入同一核銷清單。
