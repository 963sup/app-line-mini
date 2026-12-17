# project / task · 獨立工作清單 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-project-task.ts](../../application/commands/task/manage-project-task.ts)、[task-store.ts](../../application/ports/out/task/task-store.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

核對個人任務的完成、重開與移交限制。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

本人 Task：未完成 → 本人 Task：已完成 : 完成，設定 completedAt；本人 Task：已完成 → 本人 Task：未完成 : 重開，清除 completedAt；本人 Task：已完成 → 本人 Task：已完成 : 拒絕移交成 Project 草稿；note right of 本人 Task：已完成 : Task 完成狀態獨立於來源 Issue 是否關閉。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [task.ts](task.ts) · [相關測試](../../../../../tests/integration/context-activation.test.ts)

## 施工順序

## 待核對

- [ ] 區分清單完成與來源 Issue 關閉，附操作與測試路徑。
