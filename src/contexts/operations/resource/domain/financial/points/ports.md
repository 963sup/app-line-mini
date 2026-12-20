# Points 操作與驗收

| Operation                | Actor / Resource                                   | 結果                                                                                                                                                             |
| ------------------------ | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| points.program.create    | 有效 Enterprise Owner／企業                        | 唯一計畫；同名稱重送成功                                                                                                                                         |
| points.authorization.set | 有效 Enterprise Owner／當前旗下 Organization       | 依 expectedVersion 與歸附世代授權或撤銷發放                                                                                                                      |
| points.account.list      | 本人                                               | 當前企業及已持有的歷史企業帳戶                                                                                                               |
| points.account.read      | 本人、有效企業 Owner，或授權組織 Owner／自己的成員 | 本人與企業 Owner 查餘額及 50 筆交易；委派對他人僅顯示發放資格。balanceOnly 僅限本人指定企業，不接受組織與游標，回傳已確認餘額，未啟用計畫時為 null |

Points 交易 （points.transaction.grant）→ 企業 Owner 或受委派組織 Owner 向有效成員發放；企業 Owner 或受委派組織 Owner 向有效成員發放 → 同企業正 Delta，委派回執隱藏他人餘額；Points 交易 （points.transaction.deduct）→ 企業 Owner 對有效成員扣除，負 Delta 且不得透支；Points 交易 （points.transaction.reverse）→ 企業 Owner 對有效成員原交易一次完整沖銷。

入口：[RPC](../../../../../../routes/functions/resource/financial/points/points.functions.ts) · [Composition](../../../../../../bootstrap/operations/points/points-main.server.ts) · [Store](../../../../../../infrastructure/persistence/resource/firestore/resource-points.server.ts) · [頁面](../../../../../../app/pages/resource/financial/points/resource-points.route.tsx)。

[純測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/financial/points/points.test.ts) 驗證整數、來源重送及沖銷。[隔離交易測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts) 驗證跨組織累積、分權、重送、並行扣除、撤銷、重新歸附及歷史隔離。[正式頁面 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/points.spec.ts) 驗證建立、授權、發放、扣除及沖銷後重讀。交付依實際驗收。

計畫、帳戶、委派與交易回執皆受[帳本身分](model.md)約束。來源錯配沿用 conflict，無效委派不授予資格。

[PointsDependencies](../../../../application/resource-points-dependencies.out-port.ts) 是消費方所需的技術中立能力；[operatePoints](../../../../application/resource-operate-points.command.ts) 在 [UnitOfWork](../../../../../../core/transaction/transaction-unit-of-work.core.ts) 回呼內完成來源資格及帳本操作。所有 Port 必須加入同一作用域，append 不得獨立提交；重試沿用相同意圖及時間，每次嘗試重新取得來源事實。另有[非 Firestore Application 案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/application/financial/operate-points.test.ts) 驗證可替換 Port；隔離整合案例驗證原子回滾、重送、作用域失效及單／多帳戶並行，不代表正式負載上限。

Finance 具名共同交易由 executeFinancialPoints 在既有作用域內驗證 Points 資格及提交；同次發放嘗試只查核一次根預算，交易重試重新查核。來源根預算查詢及 readFinancialPointsReceipt 只披露必要事實。

Finance 交易的 financeIntentId 接受既有 UUID 或來源固定的 64 位十六進位識別。直接異動的 requestId 仍限定 UUID。Points 不解讀活動或審核狀態。[Finance 與 Points 帳本整合驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-disbursement.test.ts)
