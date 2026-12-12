# Points 操作與驗收

| Operation | Actor / Resource | 結果 |
| --- | --- | --- |
| points.program.create | 有效 Enterprise Owner／企業 | 唯一計畫；同名稱重送成功 |
| points.authorization.set | 有效 Enterprise Owner／當前旗下 Organization | 依 expectedVersion 與歸附世代授權或撤銷發放 |
| points.account.list | 本人 | 當前企業及已持有的歷史企業帳戶；仍可讀的舊組織帳戶 |
| points.account.read | 本人、有效企業 Owner，或授權組織 Owner／自己的成員 | 本人與企業 Owner 查餘額及 50 筆交易；委派對他人僅顯示發放資格；歷史組織唯讀 |
| points.transaction.grant | 企業 Owner 或受委派的組織 Owner／有效成員 | 同一企業正 Delta；委派回執不披露他人餘額 |
| points.transaction.deduct | 企業 Owner／有效成員 | 負 Delta，不能透支 |
| points.transaction.reverse | 企業 Owner／有效成員原交易 | 一次完整沖銷 |

入口：[RPC](../../routes/functions/points/points/points.functions.ts) · [Composition](../../bootstrap/operations/points/points.server.ts) · [Store](../../infrastructure/persistence/points/firestore/points.server.ts) · [頁面](../../routes/_mini-app/points/route.tsx)。

[純測試](tests/domain/points.test.ts) 驗證整數、來源重送及沖銷。[隔離交易測試](../../../tests/integration/points-ledger.test.ts) 驗證跨組織累積、分權、重送、並行扣除、撤銷、重新歸附及歷史隔離。[正式頁面](../../../tests/browser/points.spec.ts) 驗證建立、授權、發放、扣除及沖銷後重讀。交付依實際驗收。
