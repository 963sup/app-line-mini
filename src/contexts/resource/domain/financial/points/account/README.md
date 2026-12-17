# points / account · 積分帳戶 · README

[章程](../CONTEXT.md) · [領域模型](../model.md) · [操作與驗收](../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-points.ts](../../../../application/commands/financial/manage-points.ts)、[operate-points.ts](../../../../application/commands/financial/operate-points.ts)、[points-dependencies.ts](../../../../application/ports/out/financial/points-dependencies.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../ports.md) · [模型](../model.md) · [流程](../../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同企業 A 與 B 各入帳 10 點後完整沖銷 A 的直接發放 （帳戶 A）→ 回到期初餘額；同企業 A 與 B 各入帳 10 點後完整沖銷 A 的直接發放 （帳戶 B）→ 仍增加 10 點；同企業 A 與 B 各入帳 10 點後完整沖銷 A 的直接發放 （逐帳戶核對）→ 版本連續且交易後餘額一致。

[章程：適用對象與交付階段](../CONTEXT.md) · [責任邊界](#architecture) · [points-account.ts](points-account.ts) · [相關測試](../../../../../../../tests/integration/points-ledger.test.ts)

<a id="spec-圖解"></a>

### 圖解

例：帳戶 A 與 B 各發放 10 點；只沖銷 A 的 10 點，B 保留原 10 點。原交易及沖銷歷史皆保留。

## 施工順序

## 待核對

- [ ] 以帳本重算沖銷後餘額，附操作與測試路徑。
