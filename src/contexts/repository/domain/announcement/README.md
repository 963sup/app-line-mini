# repository / announcement · 文字公告 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-announcement.ts](../../application/commands/announcement/manage-announcement.ts)、[manage-restricted-announcement.ts](../../application/commands/announcement/manage-restricted-announcement.ts)、[announcement-store.ts](../../application/ports/out/announcement/announcement-store.ts)。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

核對限制來源的公告閱覽資格。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

公告於 v 版發布 （撤回）→ withdrawn，版本遞增；withdrawn，版本遞增 （以舊版本操作）→ 拒絕覆寫；withdrawn，版本遞增 （以舊 ID 重讀）→ 重新核對當前讀權；重新核對當前讀權 （收件者已撤權）→ 不能取得內容。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [announcement.ts](announcement.ts) · [相關測試](../../../../../tests/integration/context-activation.test.ts)

### 個人收件與已讀

[公告查詢](../../application/queries/announcement/read-announcement-feed.ts)先合併個人、組織及直接授權的候選庫，再於同一快照重驗讀權。撤回的內容不能進入收件匣。已讀只對應該來源世代的指定版本。[HTTP 案例](../../../../../tests/integration/context-activation.test.ts)核對改版、撤回、撤權及超過完整讀取上限的拒絕結果。
