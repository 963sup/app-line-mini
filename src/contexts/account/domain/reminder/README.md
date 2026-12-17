# account / reminder · 個人期限提醒 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-source-reminder.ts](../../application/commands/reminder/manage-source-reminder.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

重查 UTC 期限提醒的來源 （期限移至次日後重跑原日期）→ 不建立舊日期收據；重查 UTC 期限提醒的來源 （來源關閉或撤權）→ 停止送達；重查 UTC 期限提醒的來源 （同日重送）→ 保留已讀狀態。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [source-reminder.ts](source-reminder.ts) · [相關測試](../../../../../tests/integration/source-reminder.test.ts)

## 施工順序

## 待核對

- [ ] 來源期限變更後重新判定提醒，附操作與測試路徑。
