# project / project-view · 已儲存視圖 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[list-my-projects.ts](../../application/ports/out/project/list-my-projects.ts)、[manage-views.ts](../../application/ports/out/project-view/manage-views.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

三項已授權資料，保留來源順序與集合 → 標題片段篩選；標題片段篩選 （忽略大小寫後匹配）→ 依原序列出符合項目；標題片段篩選 （無符合）→ 回傳空集合；依原序列出符合項目 & 回傳空集合 （清除條件）→ 三項已授權資料，保留來源順序與集合。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [select-project-items.ts](../../../../app/features/project/views/select-project-items.ts) · [相關測試](../../../../../tests/contract/project-view-selection.test.ts)

## 施工順序

## 待核對

- [ ] 篩選後比對原始收錄集合，附操作與測試路徑。
