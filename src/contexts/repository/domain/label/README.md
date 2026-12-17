# repository / label · 標籤 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-labels.ts](../../application/ports/out/label/manage-labels.ts)、[read-labels.ts](../../application/ports/out/label/read-labels.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

兩庫有同名標籤，目標為 R1 工項 （指定 R1 有效標籤）→ 在 R1 建立關係；兩庫有同名標籤，目標為 R1 工項 （指定 R2 標籤）→ 拒絕；不寫關係或時間軸。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [classifications.server.ts](../../../../infrastructure/persistence/repository/firestore/classifications.server.ts) · [相關測試](../../tests/integration/label/manage-labels.test.ts)

## 施工順序

## 待核對

- [ ] 檢查跨庫同名標籤的識別，附操作與測試路徑。
