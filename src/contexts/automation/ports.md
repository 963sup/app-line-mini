# Automation 操作與 Port

同一帳戶中的跨庫後續工作由 read、run 接入。同一個人帳戶的本人或同一組織的直接 Owner 明示發起，兩端以當前 Repository 資格驗證。讀取執行結果需由原操作者持當前資格重讀。

同一交易的 Run Store，加上 Repository 的顯式來源查詢、可寫確認與目的建 Issue 能力。

[HTTP](../../routes/api/automation/follow-ups/route.ts) · [輸入輸出及 Operation ID](contracts/operations/follow-up/follow-up.contract.ts) · [Bootstrap](../../bootstrap/operations/automation/follow-up.server.ts) · [用例](application/commands/follow-up/run-follow-up.ts) · [出站 Port](application/ports/out/follow-up/follow-up-store.ts) · [Firestore Adapter](../../infrastructure/persistence/automation/firestore/follow-up.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)
