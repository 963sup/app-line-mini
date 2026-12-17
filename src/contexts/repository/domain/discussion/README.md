# repository / discussion · 討論與答案 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-discussions.ts](../../application/ports/out/discussion/manage-discussions.ts)、[ports/out/insights/read-insights.ts](../../application/ports/out/insights/read-insights.ts)、[queries/insights/read-insights.ts](../../application/queries/insights/read-insights.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

問答 A 的待採納留言屬於 A 且未刪除？ （否，例如來自討論 版本相符？）→ 拒絕；問答 A 的待採納留言屬於 A 且未刪除？ （是）→ 版本相符？；版本相符？ （否）→ 拒絕；版本相符？ （是）→ 更新答案引用及版本；保留留言內容與討論關閉狀態。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [discussions.server.ts](../../../../infrastructure/persistence/repository/firestore/discussions.server.ts) · [相關測試](../../tests/integration/discussion/manage-discussions.test.ts)

## 施工順序

## 待核對

- [ ] 核對答案所屬討論，附操作與測試路徑。
