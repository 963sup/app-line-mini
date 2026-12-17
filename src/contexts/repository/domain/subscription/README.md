# repository / subscription · 儲存庫關注 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-watch.ts](../../application/commands/subscription/manage-watch.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

核對取消及重新關注的事件窗口。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

關注政策與通知串已讀狀態獨立 → 取消後於 t2 重新關注；取消後於 t2 重新關注 （事件早於 t2）→ 不補送；取消後於 t2 重新關注 （事件恰為 t2）→ 按事件類型及當前資格判定；取消後於 t2 重新關注 （重送相同政策）→ 保留 since = t2。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [repository-watch.ts](repository-watch.ts) · [相關測試](../../../../../tests/integration/subscription.test.ts)

## 施工順序

## 待核對

- [ ] 取消關注後核對既有已讀狀態，附操作與測試路徑。
