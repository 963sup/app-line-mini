# repository / conversation · 群聊證據 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[archive-attachment.ts](../../application/commands/conversation/archive-attachment.ts)、[deliver-conversation-response.ts](../../application/commands/conversation/deliver-conversation-response.ts)、[operate-confirmed-tool.ts](../../application/commands/conversation/operate-confirmed-tool.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同一來源快照的候選修訂 → 目標皆存在且批內唯一？；目標皆存在且批內唯一？ （否：找不到目標或重複修訂）→ 拒絕整批；目標皆存在且批內唯一？ （是）→ 套用候選修訂，仍待人工確認；套用候選修訂，仍待人工確認 → 使用證據前重驗政策與來源。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [review-candidates.ts](review-candidates.ts) · [相關測試](../../tests/domain/conversation/candidate.test.ts)

## 施工順序

## 待核對

- [ ] 群組政策變動後核對證據可用範圍，附操作與測試路徑。
