# finance / budget · 預算 · README

[章程](../governance.md) · [領域模型](../model.md) · [操作與驗收](../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[operate-budget.ts](../../../application/commands/financial/operate-budget.ts)、[operate-disbursement.ts](../../../application/commands/financial/operate-disbursement.ts)、[receive-checkout.ts](../../../application/event-handlers/financial/receive-checkout.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

核對預算世代、撥配及可用額度。

[操作與資格](../ports.md) · [模型](../model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

核對費用歸屬的預算期間與世代 → 容量 100：已撥配 30、已消耗 20；容量 100：已撥配 30、已消耗 20 （查可用額度）→ 100 − 30 − 20 = 50；容量 100：已撥配 30、已消耗 20 （容量縮減至 49，低於已撥配與已消耗合計）→ 拒絕，原額度不變；核對費用歸屬的預算期間與世代 （歸附或所有權世代變更）→ 不得沿用原額度。

[章程：適用對象與交付階段](../governance.md) · [責任邊界](#architecture) · [budget.ts](../budget.ts) · [相關測試](../../../../../../tests/integration/finance-budget.test.ts)

## 施工順序

## 待核對

- [ ] 核對費用歸屬的預算期間，附操作與測試路徑。
