# repository / confirmed-item · 確認事項 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

已確認事項的後續操作先核對政策管理者、政策 ID、來源種類、事項 ID 與來源版本。圖中列出核對通過後，各目的用例接受的操作。

- 改期 → Project 待辦；改期 → Content 行程與提醒；結案 → Project 待辦。
- 結案 （僅提醒）→ Content 行程與提醒；取消 → Content 行程與提醒；提交報帳憑證 → Finance 費用申報。
- 撤回 → Content 公告。

操作與事項種類不符時回傳 `conflict`。目的用例在同一交易內判定權限與狀態轉移。改期會傳入預期日期，與[來源版本](../../model.md#交談證據與後續效果)分開核對。

[行程與提醒](../../application/commands/conversation/manage-calendar-entry.ts) · [目的操作轉換](../../application/commands/conversation/operate-confirmed-tool.ts) · [來源與意圖檢查](../../application/commands/conversation/prepare-conversation-operation.ts)

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

核對確認日期與原始證據的對應。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

採用日期為 null 的活動 （指定有效曆日）→ 保存所選曆日，不擴成 UTC 起訖區間；保存所選曆日，不擴成 UTC 起訖區間 （同日重送）→ 保存所選曆日，不擴成 UTC 起訖區間；保存所選曆日，不擴成 UTC 起訖區間 （以過期 expectedDate 改期）→ 拒絕，保留原日期。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [calendar-entry.ts](calendar-entry.ts) · [日曆用例](../../application/commands/conversation/manage-calendar-entry.ts)

## 施工順序

## 待核對

- [ ] 核對確認日期與原始證據的對應，附操作與測試路徑。
