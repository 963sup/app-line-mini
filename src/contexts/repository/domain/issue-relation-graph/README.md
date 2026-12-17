# repository / issue-relation-graph · 工項關係 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[ports/out/insights/read-insights.ts](../../application/ports/out/insights/read-insights.ts)、[queries/insights/read-insights.ts](../../application/queries/insights/read-insights.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

已有同類邊 A → B → C （新增 C → 已有同類邊 A → B → C）→ 成環：父子與依賴均拒絕；已有同類邊 A → B → C （新增 D → B 作為第二個父節點）→ 父子模式拒絕；已有同類邊 A → B → C （新增 D → B 作為無環依賴）→ 依賴模式允許。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [relations.ts](../../../iam/domain/relationship/issue-hierarchy.ts) · [相關測試](../../tests/integration/issue/manage-issue-relations.test.ts)

## 施工順序

## 待核對

- [ ] 檢查父子或依賴關係形成循環的處理，附操作與測試路徑。

[依賴端點](dependency-insights.ts)比對授權庫與實際 Issue 歸屬，舊資料未知狀態不列為已結案。[驗收](../../tests/domain/source-insights.test.ts)
