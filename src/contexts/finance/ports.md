# Finance 操作與 Port

組織費用申請與獨立人工核銷由 read、submit、approve、reject 接入。具有完整來源讀權的組織成員提交。具有同組織直接 Owner 資格的另一人可核准或拒絕。需有當前組織和來源資格才處理，讀取還須為申請人或有效 Owner。Tools 清單與單筆讀取由 Finance 共用對當前資格和固定收據的查核。

費用交易 Store 與同一交易中可重讀的 Repository File Revision。Bootstrap 注入組織、來源與核銷資格。

[HTTP](../../routes/api/finance/claims/route.ts) · [輸入輸出及 Operation ID](contracts/operations/expense-claim/expense-claim.contract.ts) · [Bootstrap](../../bootstrap/operations/finance/expense-claim.server.ts) · [用例](application/commands/expense-claim/manage-expense-claim.ts) · [出站 Port](application/ports/out/expense-claim/expense-claim-store.ts) · [Firestore Adapter](../../infrastructure/persistence/finance/firestore/expense-claim.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)
