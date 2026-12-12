# Finance 操作與 Port

組織費用申請與獨立人工核銷由 read、submit、approve、reject 接入。具有完整來源讀權的組織成員提交。具有同組織直接 Owner 資格的另一人可核准或拒絕。需有當前組織和來源資格才處理，讀取還須為申請人或有效 Owner。Tools 清單與單筆讀取由 Finance 共用對當前資格和固定收據的查核。

費用交易 Store 與同一交易中可重讀的 Content File Revision。Bootstrap 在同一交易讀取來源 Repository 與 IAM 已評估的所有者資格。Finance 的具名應用契約將其轉成費用申請及核銷資格，供 HTTP、直接 Tools 與群聊草稿共用。

[HTTP](../../routes/api/finance/claims/route.ts) · [輸入輸出及 Operation ID](contracts/operations/expense-claim/expense-claim.contract.ts) · [Bootstrap](../../bootstrap/operations/finance/expense-claim.server.ts) · [用例](application/commands/expense-claim/manage-expense-claim.ts) · [出站 Port](application/ports/out/expense-claim/expense-claim-store.ts) · [Firestore Adapter](../../infrastructure/persistence/finance/firestore/expense-claim.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)

已具名的核准費用彙總 `summarize` 接受至多 30 筆明確申報引用，逐筆沿用單筆讀取的組織成員、來源完全讀權、申報人或核銷者資格及固定收據查核。只統計仍可讀的核准申報，依原幣回傳件數與十進位最小貨幣單位字串。彙總涵蓋提供的引用。

## 預算入口

| Operation | 意圖 |
| --- | --- |
| finance.budget.create | 企業根預算建立 |
| finance.budget.read | 單一授權範圍及可用容量 |
| finance.budget.adjust | 企業根容量調整 |
| finance.allocation.allocate | 父子原子撥配 |
| finance.allocation.reclaim | 父子原子收回 |

[RPC](../../routes/functions/finance/budget/budget.functions.ts) · [契約](contracts/operations/budget/budget.contract.ts) · [用例](application/commands/budget/operate-budget.ts) · [Port](application/ports/out/budget/budget-dependencies.ts) · [隔離驗收](../../../tests/integration/finance-budget.test.ts)。正式生效依章程及發布驗收。

| Operation | 意圖 |
| --- | --- |
| finance.allocation.list | 原父層的現行及歷史直接撥配分頁 |
| finance.allocation.readHistorical / recover | 原父層讀取及回收凍結額度 |
| finance.request.submit / read / list | 本人提交、依當前資格查閱 |
| finance.request.approve / reject / withdraw | 具名獨立審核或本人撤回 |
| finance.request.history | 本人歷史，僅本人財務投影；可依原意圖撤回及核對 |
| finance.reward.recipients | 已授權管理範圍內分頁名冊選擇，不授予發放資格 |
| finance.reward.grant | 指定預算發放獎勵 |
| finance.disbursement.reconcile | 依來源授權核對原始及沖銷回執，不披露餘額 |
| finance.disbursement.reverse | 合法原交易沖銷及返還原消耗 |

[財務意圖 RPC](../../routes/functions/finance/disbursement/disbursement.functions.ts) · [契約](contracts/operations/disbursement/disbursement.contract.ts) · [交易用例](application/commands/disbursement/operate-disbursement.ts) · [隔離驗收](../../../tests/integration/finance-disbursement.test.ts)。
