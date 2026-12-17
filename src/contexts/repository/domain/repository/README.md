# repository / repository · 庫與歸屬 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[create-repository.ts](../../application/commands/repository/create-repository.ts)、[manage-version-control.ts](../../application/commands/version-control/manage-version-control.ts)、[manage-issue.ts](../../application/ports/in/issue/manage-issue.ts)。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

移轉前後比對庫 ID 與直接指派。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

私有庫移轉，庫 ID 不變 → 清除舊來源授權；清除舊來源授權 → 分別重驗摘要讀權與活動參與資格；分別重驗摘要讀權與活動參與資格 （只有原組織基礎權限）→ 舊來源失效；分別重驗摘要讀權與活動參與資格 （另有現行授權）→ 依有效新來源判定。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [can-read-repository.ts](../../../relationship/domain/relationship/permission.ts) · [相關測試](../../tests/integration/repository/transfer-repository.test.ts)

## 施工順序

## 待核對

- [ ] 移轉前後比對庫 ID 與直接指派，附操作與測試路徑。
