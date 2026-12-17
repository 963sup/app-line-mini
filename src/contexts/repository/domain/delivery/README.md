# repository / delivery · 群組派送資格 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[line-group-issue-closed.ts](../../application/event-handlers/delivery/line-group-issue-closed.ts)、[group-notification-sources.ts](../../application/ports/out/delivery/group-notification-sources.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

公開未封存來源排入 Issue 關閉通知 → 送出前或重試時綁定仍有效？；送出前或重試時綁定仍有效？ （否）→ 停止派送；送出前或重試時綁定仍有效？ （是）→ 來源仍公開且未封存？；來源仍公開且未封存？ （否）→ 停止派送；來源仍公開且未封存？ （是）→ 再核對派送資格。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [group-delivery.ts](group-delivery.ts) · [相關測試](../../../../../tests/integration/line-group-notifications.test.ts)

## 施工順序

## 待核對

- [ ] 綁定失效時重驗派送資格，附操作與測試路徑。
