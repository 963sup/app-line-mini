# Finance 操作與 Port

核對當前組織與來源資格 → 組織費用申報；組織費用申報 （submit）→ 具完整來源讀權的組織成員；組織費用申報 （approve 或 reject）→ 同組織另一位直接 Owner 獨立人工核銷；組織費用申報 （read）→ 申請人或有效 Owner；申請人或有效 Owner → Tools 清單與單筆共用 Finance 資格及固定收據查核。

費用交易 Store 與同一交易中可重讀的 Content File Revision。Bootstrap 組裝來源 Adapter，由 Repository 與 IAM 在同一交易提供來源權限與所有者資格。Finance 的具名應用契約將其轉成費用申請及核銷資格，供 HTTP、直接 Tools 與群聊草稿共用。

[HTTP](../../../../../routes/api/finance/claims/route.ts) · [輸入輸出及 Operation ID](../../../contracts/resource-expense-claim-expense-claim.contract.ts) · [Bootstrap](../../../../../bootstrap/operations/finance/finance-expense-claim.server.ts) · [用例](../../../application/resource-manage-expense-claim.command.ts) · [出站 Port](../../../application/resource-expense-claim-store.out-port.ts) · [Firestore Adapter](../../../../../infrastructure/persistence/resource/firestore/resource-expense-claim.server.ts) · [隔離交易驗證 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

[庫內費用用例](../../../application/resource-repository-expenses.service.ts)先核對歸屬再以目前世代綁定 Store。[資格判斷](../../../application/resource-expense-claim-access.service.ts)與[清單投影](../../../application/resource-read-expense-claims.query.ts)共用單筆揭露規則。[核准費用彙總](model.md#核准費用彙總)逐筆依同一資格重讀。

[個人費用總覽](../../../application/resource-read-personal-expenses.query.ts)從同一次交易讀取本人會員資格、草稿與申報，並在 Application 篩選付款組織。[費用 Adapter](../../../../../infrastructure/persistence/resource/firestore/resource-user-expense.server.ts) 與收據寫入共用有效的 TransactionScope。

## 預算入口

預算及財務意圖共用[資源路徑與世代欄位](../../../contracts/resource-budget-scope.schema.ts)。[BudgetStore](../../../application/resource-budget-dependencies.out-port.ts) 讀取單筆及列出子層時都必須傳入完整的 BudgetIdentity。企業根預算的兩個世代皆為 0。組織預算只固定歸附世代，儲存庫預算另固定所有權世代。[儲存鍵](../../../../../infrastructure/persistence/resource/firestore/resource-budget-key.server.ts)依序編碼企業、組織、儲存庫、歸附世代及所有權世代。缺少的組織或儲存庫以 `null` 表示，預算文件、子層查詢、費率回執與財務意圖沿用相同編碼。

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

[RPC](../../../../../routes/functions/resource/financial/budget/budget.functions.ts) · [契約](../../../contracts/resource-budget-budget.contract.ts) · [用例](../../../application/resource-operate-budget.command.ts) · [Port](../../../application/resource-budget-dependencies.out-port.ts) · [隔離驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-budget.test.ts)。正式生效依章程及發布驗收。

## 財務意圖入口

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

[財務意圖 RPC](../../../../../routes/functions/resource/financial/disbursement/disbursement.functions.ts) · [契約](../../../contracts/resource-disbursement-disbursement.contract.ts) · [交易用例](../../../application/resource-operate-disbursement.command.ts) · [財務意圖、版本重送與競爭驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-disbursement.test.ts)。

[簽退審核](governance.md#簽退審核) 由 `finance-checkout` 將 Repository 的公開事件交給[簽退接收用例](../../../application/resource-receive-checkout.handler.ts)，待審建立與投遞確認同交易。既有 list / read 回傳 checkout 的場次區間，history 不帶區間。approve 僅對 checkout 要求 amount，一般請款不得改量。駁回沿用 reject，沖銷沿用 reverse。送審與直接獎勵仍只接受 UUID。

[費率設定](../../../contracts/resource-budget-budget.contract.ts) 帶入當前庫預算版本、歸附與歸屬世代、requestId 和 rate（points、intervalMinutes，或 null 停用）。相同操作者與意圖重送回傳原版本，不同意圖或過期版本衝突。只有當前預算 read 回傳 checkoutRate，父層清單及歷史回收不揭露。簽退案件 read / list 包含固定試算，history 不含費率明細。[設定驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-budget.test.ts) · [簽退與費率雙人驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/activity.spec.ts)

- Disbursement list 的 pendingOnly 以組織為界，可指定單庫。以實體頁續查，過濾後空頁仍可能有下一頁。單庫一般 list 的 summary 只提供管理者當代庫簽退統計。
- history 可用 checkoutIds 查本人 1 至 50 個場次，或用 recentDecisions 查最近 10 筆已決簽退，兩者與分頁游標互斥。均不含位置與費率。僅本人指定 checkoutIds 並要求 includeSuggestion 可取得待審案件的固定建議點數，未設定則省略，溢位為 null。
- Budget read 的 rateHistory 限當代庫預算，按版本倒序讀取最近 10 筆具結構化異動的收據。舊收據不回填。
