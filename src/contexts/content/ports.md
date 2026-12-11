# Content 操作與 Port

獨立文字公告的發布與撤回由 read、publish、withdraw 接入。來源 Repository 的個人本人或組織直接 Owner 具有發布與撤回資格。具來源完整讀權的 Actor 可讀已發布公告。

按範圍讀與寫公告的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。

[HTTP](../../routes/api/content/announcements/route.ts) · [輸入輸出及 Operation ID](contracts/operations/announcement/announcement.contract.ts) · [Bootstrap](../../bootstrap/operations/content/announcement.server.ts) · [用例](application/commands/announcement/manage-announcement.ts) · [出站 Port](application/ports/out/announcement/announcement-store.ts) · [Firestore Adapter](../../infrastructure/persistence/content/firestore/announcement.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)

直接 Tools 的清單與單筆讀取沿用公告的發布狀態，修訂經同一 Content 用例檢查管理資格、封存與當前版次。撤回後保留記錄，停止披露。[來源判定](application/commands/announcement/manage-announcement.ts) · [清單驗收](../../../tests/integration/context-activation.test.ts)

## Files

Content 持有檔案和不可變修訂。讀取及寫入由來源 Repository 的現行資格決定，下載按固定版次解析實體物件。跨域消費者在原有交易內經 Content 查核版本。Issue 證據關係仍由 Repository 寫入。[領域契約](domain/file/README.md) · [Content 版本查核](../../bootstrap/operations/content/file/read-file-reference.server.ts) · [寫入驗收](tests/integration/file/write-file.test.ts) · [讀取驗收](tests/integration/file/read-files.test.ts)。

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。
