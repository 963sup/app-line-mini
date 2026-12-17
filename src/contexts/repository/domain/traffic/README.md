# repository / traffic · 流量觀測 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[observe-visit.ts](../../application/commands/traffic/observe-visit.ts)、[ports/out/insights/read-insights.ts](../../application/ports/out/insights/read-insights.ts)、[queries/insights/read-insights.ts](../../application/queries/insights/read-insights.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同一 UTC 日、同一訪客 （訪問 ID 甲、乙）→ 訪問 2 次、訪客 1 人；不跨日加總去重；同一 UTC 日、同一訪客 （同 ID 同內容重送）→ 不增加次數；同一 UTC 日、同一訪客 （沿用 ID 更換訪客）→ conflict。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [traffic.ts](traffic.ts) · [相關測試](../../tests/integration/insights/source-insights.test.ts)

## 施工順序

## 待核對

- [ ] 檢查同一時段的訪問計數口徑，附操作與測試路徑。
