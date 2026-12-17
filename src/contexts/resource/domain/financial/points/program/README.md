# points / program · 積分計畫 · README

[章程](../CONTEXT.md) · [領域模型](../model.md) · [操作與驗收](../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-points.ts](../../../../application/commands/financial/manage-points.ts)、[points-store.ts](../../../../application/ports/out/financial/points-store.ts)、[read-points.ts](../../../../application/queries/financial/read-points.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../ports.md) · [模型](../model.md) · [流程](../../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

每企業一個新發行計畫 （企業與 UID 均相同）→ 共用餘額；每企業一個新發行計畫 （同一人分屬兩企業）→ 分帳；每企業一個新發行計畫 （舊組織帳本）→ 只查歷史，不自動併入企業餘額。

[章程：適用對象與交付階段](../CONTEXT.md) · [責任邊界](#architecture) · [points-program.ts](points-program.ts) · [相關測試](../../../../../../../tests/integration/points-ledger.test.ts)

<a id="spec-圖解"></a>

### 圖解

企業計畫與 UID 共同界定餘額；舊組織帳本唯讀。

ENTERPRISE  1 對 0..1  PROGRAM : issues；PROGRAM  1 對 0..n  ACCOUNT : scopes；USER  1 對 0..n  ACCOUNT : holds。

## 施工順序

## 待核對

- [ ] 核對不同計畫的適用範圍，附操作與測試路徑。
