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
| finance.budget.setCheckoutRate | 具庫完整讀權的組織直接 Owner 設定或停用該庫的簽退費率 |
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

[簽退審核](CONTEXT.md#簽退審核) 由 `finance-checkout` 消費 Repository 的公開事件，待審建立與投遞確認同交易。既有 list / read 回傳 checkout 的場次區間，history 不帶區間。approve 僅對 checkout 要求 amount，一般請款不得改量。駁回沿用 reject，沖銷沿用 reverse。送審與直接獎勵仍只接受 UUID。[重送與競爭](../../../tests/integration/finance-disbursement.test.ts) · [正式入口](../../../tests/e2e/activity.spec.ts)

[費率設定](contracts/operations/budget/budget.contract.ts) 帶入當前庫預算版本、歸附與歸屬世代、requestId 和 rate（points、intervalMinutes，或 null 停用）。相同操作者與意圖重送回傳原版本，不同意圖或過期版本衝突。只有當前預算 read 回傳 checkoutRate，父層清單及歷史回收不揭露。簽退案件 read / list 包含固定試算，history 不含費率明細。[設定驗收](../../../tests/integration/finance-budget.test.ts) · [版本與重送](../../../tests/integration/finance-disbursement.test.ts) · [雙人驗收](../../../tests/e2e/activity.spec.ts)

- Disbursement list 的 pendingOnly 以組織為界，可指定單庫。以實體頁續查，過濾後空頁仍可能有下一頁。單庫一般 list 的 summary 只提供管理者當代庫簽退統計。
- history 可用 checkoutIds 查本人 1 至 50 個場次，或用 recentDecisions 查最近 10 筆已決簽退，兩者與分頁游標互斥。均不含位置與費率。僅本人指定 checkoutIds 並要求 includeSuggestion 可取得待審案件的固定建議點數，未設定則省略，溢位為 null。
- Budget read 的 rateHistory 限當代庫預算，按版本倒序讀取最近 10 筆具結構化異動的收據。舊收據不回填。
