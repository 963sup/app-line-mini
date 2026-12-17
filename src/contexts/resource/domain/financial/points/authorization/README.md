# points / authorization · 積分授權 · README

[章程](../CONTEXT.md) · [領域模型](../model.md) · [操作與驗收](../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-points.ts](../../../../application/commands/financial/manage-points.ts)、[operate-points.ts](../../../../application/commands/financial/operate-points.ts)、[points-store.ts](../../../../application/ports/out/financial/points-store.ts)。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

核對跨計畫的操作資格。

[操作與資格](../ports.md) · [模型](../model.md) · [流程](../../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

組織退出後重新歸附原企業 （沿用舊委派）→ 歸附世代不同，委派失效；組織退出後重新歸附原企業 （重新委派）→ 操作者是本組織有效 Owner？；操作者是本組織有效 Owner？ （否）→ 不得依此委派發放；操作者是本組織有效 Owner？ （是）→ 只可向本組織在籍成員發放；不得扣除或沖銷。

[章程：適用對象與交付階段](../CONTEXT.md) · [責任邊界](#architecture) · [points-authorization.ts](points-authorization.ts) · [相關測試](../../../../../../../tests/integration/points-ledger.test.ts)

## 施工順序

## 待核對

- [ ] 核對跨計畫的操作資格，附操作與測試路徑。
