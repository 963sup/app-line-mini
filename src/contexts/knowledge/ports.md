# Knowledge 操作與 Port

有固定證據的知識主張及其發布由 read、draft、verify、publish、withdraw 接入。來源 Repository 的個人本人或組織直接 Owner 撰寫、明示驗證、發布和撤回。草稿或已驗證尚未發布時僅 Owner 可讀。發布後，查閱者須具完整來源讀權。

operateKnowledgeEntry 由 Application 選擇共同 UnitOfWork，透過具名 Port 在同一有效範圍核對 Repository 所有權、IAM 資格、條目 Store 及 Content File Revision。Bootstrap 僅注入來源能力和執行器。

[HTTP](../../routes/api/knowledge/entries/route.ts) · [輸入輸出及 Operation ID](contracts/operations/knowledge-entry/knowledge-entry.contract.ts) · [Bootstrap](../../bootstrap/operations/knowledge/knowledge-entry.server.ts) · [用例](application/commands/knowledge-entry/manage-knowledge-entry.ts) · [出站 Port](application/ports/out/knowledge-entry/knowledge-entry-store.ts) · [Firestore Adapter](../../infrastructure/persistence/knowledge/firestore/knowledge-entry.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)
