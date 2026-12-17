# repository / milestone · 里程碑 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 責任邊界

里程碑 （業務歸屬）→ repository 章程；里程碑 （跨域關係）→ 領域地圖；里程碑 → 操作與驗收；操作與驗收 → 里程碑 來源用例；里程碑 來源用例 → 核對領域模型規則。

[章程](../../CONTEXT.md) · [領域地圖](../../../domain-map.md) · [操作與驗收](../../ports.md) · [領域模型](../../model.md)

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

為 R1 工項指派里程碑，按識別核對庫歸屬 → 里程碑屬 R1 且有效？；里程碑屬 R1 且有效？ （是）→ 以識別建立引用，名稱相同不足以判定；里程碑屬 R1 且有效？ （否，例如指定 R2 里程碑）→ 拒絕並保留原引用。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [classifications.server.ts](../../../../infrastructure/persistence/repository/firestore/classifications.server.ts) · [相關測試](../../tests/integration/milestone/manage-milestones.test.ts)

## 施工順序

## 待核對

- [ ] 核對工項與里程碑的庫歸屬，附操作與測試路徑。
