# finance / expense-claim · 費用核銷 · README

[章程](../governance.md) · [領域模型](../model.md) · [操作與驗收](../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-conversation-expense.ts](../../../application/commands/financial/manage-conversation-expense.ts)、[manage-expense-claim.ts](../../../application/commands/financial/manage-expense-claim.ts)、[manage-personal-expense.ts](../../../application/commands/financial/manage-personal-expense.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../ports.md) · [模型](../model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

草稿保留原輸入 → 有效幣別及金額等申報資料齊備？；有效幣別及金額等申報資料齊備？ （否）→ 保留草稿，不產生正式申報；有效幣別及金額等申報資料齊備？ （是）→ 核對承擔組織、固定收據與來源資格；核對承擔組織、固定收據與來源資格 → 交另一位有效 Owner 審核。

[章程：適用對象與交付階段](../governance.md) · [責任邊界](#architecture) · [expense-draft.ts](../expense-draft.ts) · [相關測試](../../../../../../tests/integration/context-activation.test.ts)

<a id="spec-圖解"></a>

### 圖解

申報人保存草稿並補齊金額、幣別；費用治理核對組織、固定收據及來源資格；另一位有效 Owner 審核申報。

## 施工順序

## 待核對

- [ ] 檢查待補證據草稿能否進入核准，附操作與測試路徑。
