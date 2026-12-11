# Finance 操作與 Port

組織費用申請與獨立人工核銷由 read、submit、approve、reject 接入。具有完整來源讀權的組織成員提交。具有同組織直接 Owner 資格的另一人可核准或拒絕。需有當前組織和來源資格才處理，讀取還須為申請人或有效 Owner。Tools 清單與單筆讀取由 Finance 共用對當前資格和固定收據的查核。

費用交易 Store 與同一交易中可重讀的 Content File Revision。Bootstrap 在同一交易讀取來源 Repository 與 IAM 已評估的所有者資格。Finance 的具名應用契約將其轉成費用申請及核銷資格，供 HTTP、直接 Tools 與群聊草稿共用。

[HTTP](../../routes/api/finance/claims/route.ts) · [輸入輸出及 Operation ID](contracts/operations/expense-claim/expense-claim.contract.ts) · [Bootstrap](../../bootstrap/operations/finance/expense-claim.server.ts) · [用例](application/commands/expense-claim/manage-expense-claim.ts) · [出站 Port](application/ports/out/expense-claim/expense-claim-store.ts) · [Firestore Adapter](../../infrastructure/persistence/finance/firestore/expense-claim.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)

已具名的核准費用彙總 `summarize` 接受至多 30 筆明確申報引用，逐筆沿用單筆讀取的組織成員、來源完全讀權、申報人或核銷者資格及固定收據查核。只統計仍可讀的核准申報，依原幣回傳件數與十進位最小貨幣單位字串。彙總涵蓋提供的引用。
