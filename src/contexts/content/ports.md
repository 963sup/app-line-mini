# Content 操作與 Port

獨立文字公告的發布與撤回由 read、publish、withdraw 接入。來源 Repository 的個人本人或組織直接 Owner 具有發布與撤回資格。具來源完整讀權的 Actor 可讀已發布公告。

按範圍讀與寫公告的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。

[HTTP](../../routes/api/content/announcements/route.ts) · [輸入輸出及 Operation ID](contracts/operations/announcement/announcement.contract.ts) · [Bootstrap](../../bootstrap/operations/content/announcement.server.ts) · [用例](application/commands/announcement/manage-announcement.ts) · [出站 Port](application/ports/out/announcement/announcement-store.ts) · [Firestore Adapter](../../infrastructure/persistence/content/firestore/announcement.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)

直接 Tools 清單與單筆讀取沿用公告的發布狀態。撤回後保留記錄，停止披露。[來源判定](application/commands/announcement/manage-announcement.ts) · [清單驗收](../../../tests/integration/context-activation.test.ts)
