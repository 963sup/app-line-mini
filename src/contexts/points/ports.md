# Points 操作與驗收

| Operation | Actor / Resource | 結果 |
| --- | --- | --- |
| points.program.create | 有效 Organization Owner／組織 | 唯一計畫；同名稱重送成功，不同名稱衝突 |
| points.account.read | 本人或有效 Owner／現行組織成員帳戶 | 計畫、餘額、50 筆交易及游標；只有 Owner 得名冊 |
| points.transaction.grant | 有效 Owner／現行成員 | 正 Delta |
| points.transaction.deduct | 有效 Owner／現行成員 | 負 Delta，不能透支 |
| points.transaction.reverse | 有效 Owner／原帳戶的原交易 | 一次完整沖銷 |

入口：[RPC](../../routes/functions/points/points/points.functions.ts) · [Composition](../../bootstrap/operations/points/points.server.ts) · [Store](../../infrastructure/persistence/points/firestore/points.server.ts) · [頁面](../../routes/_mini-app/points/route.tsx)。

[純測試](tests/domain/points.test.ts) 驗證整數與沖銷規則。[隔離交易測試](../../../tests/integration/points-ledger.test.ts) 驗證重送、不同 payload、並行扣除、隔離、撤權及重讀。實際生效以執行結果為準。正式路由需要 Build、Bundle、登入及瀏覽器驗收。
