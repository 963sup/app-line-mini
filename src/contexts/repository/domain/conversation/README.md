# repository / conversation · 群聊證據 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

[操作用例](../../application/commands/conversation/operate-conversation.ts)選擇快照或寫入交易，模型返回後重驗來源。私訊使用第二次身分查詢核對收件人，改綁或撤銷時不交付內文。

直接引用見[archive-attachment.ts](../../application/commands/conversation/archive-attachment.ts)、[deliver-conversation-response.ts](../../application/commands/conversation/deliver-conversation-response.ts)、[operate-confirmed-tool.ts](../../application/commands/conversation/operate-confirmed-tool.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同一來源快照的候選修訂 → 目標皆存在且批內唯一？；目標皆存在且批內唯一？ （否：找不到目標或重複修訂）→ 拒絕整批；目標皆存在且批內唯一？ （是）→ 套用候選修訂，仍待人工確認；套用候選修訂，仍待人工確認 → 使用證據前重驗政策與來源。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [review-candidates.ts](review-candidates.ts) · [相關測試](../../tests/domain/conversation/candidate.test.ts)

### 來源與可見範圍

[背景處理與個人查詢](../../application/queries/conversation/permits-conversation-policy.ts)分別匹配政策世代及操作者，兩者都要重驗有效期限及當前綁定。附件在下載前與發布前各檢查一次。[附件案例](../../tests/application/conversation/digest-recipient.test.ts)及[摘要案例](../../tests/application/conversation/scheduled-digest.test.ts)涵蓋撤回、版本變更與收件者失效。
