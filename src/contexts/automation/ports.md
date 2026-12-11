# Automation 操作與 Port

同一帳戶中的跨庫後續工作由 read、run 接入。同一個人帳戶的本人或同一組織的直接 Owner 明示發起，兩端以當前 Repository 資格驗證。重送已提交結果及獨立讀取時，原操作者須有兩端當前完整讀取資格，且兩端歸屬世代須符合收據。

同一交易內使用 Run Store 和兩端 Repository 的完整讀取快照。尚無收據的執行才查驗來源 Issue 狀態並呼叫目的 Issue 建立能力。

[HTTP](../../routes/api/automation/follow-ups/route.ts) · [輸入輸出及 Operation ID](contracts/operations/follow-up/follow-up.contract.ts) · [Bootstrap](../../bootstrap/operations/automation/follow-up.server.ts) · [用例](application/commands/follow-up/run-follow-up.ts) · [出站 Port](application/ports/out/follow-up/follow-up-store.ts) · [Firestore Adapter](../../infrastructure/persistence/automation/firestore/follow-up.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)
