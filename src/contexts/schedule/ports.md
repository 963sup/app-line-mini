# Schedule 操作與 Port

正式單次行程的建立、改期與取消由 read、schedule、reschedule、cancel 接入。來源 Repository 的個人本人或組織直接 Owner 安排、改期和取消。查閱者需有當前完整來源讀權。

按範圍讀與寫行程的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。

[HTTP](../../routes/api/schedule/appointments/route.ts) · [輸入輸出及 Operation ID](contracts/operations/appointment/appointment.contract.ts) · [Bootstrap](../../bootstrap/operations/schedule/appointment.server.ts) · [用例](application/commands/appointment/manage-appointment.ts) · [出站 Port](application/ports/out/appointment/appointment-store.ts) · [Firestore Adapter](../../infrastructure/persistence/schedule/firestore/appointment.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)
