# Knowledge 操作與 Port

有固定證據的知識主張及其發布由 read、draft、verify、publish、withdraw 接入。來源 Repository 的個人本人或組織直接 Owner 撰寫、明示驗證、發布和撤回。草稿或已驗證尚未發布時僅 Owner 可讀。發布後，查閱者須具完整來源讀權。

條目交易 Store 與同一交易中可重讀的 Repository File Revision。Bootstrap 注入 Repository 與 IAM 資格。

[HTTP](../../routes/api/knowledge/entries/route.ts) · [輸入輸出及 Operation ID](contracts/operations/knowledge-entry/knowledge-entry.contract.ts) · [Bootstrap](../../bootstrap/operations/knowledge/knowledge-entry.server.ts) · [用例](application/commands/knowledge-entry/manage-knowledge-entry.ts) · [出站 Port](application/ports/out/knowledge-entry/knowledge-entry-store.ts) · [Firestore Adapter](../../infrastructure/persistence/knowledge/firestore/knowledge-entry.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)
