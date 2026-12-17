# account / achievement · 首次成就 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[evaluate-issue-achievement.ts](../../application/commands/achievement/evaluate-issue-achievement.ts)。重送與並行案例見[issue-achievement.test.ts](../../../../../tests/integration/issue-achievement.test.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

工項關閉 （duplicate）→ 不授予成就；工項關閉 （completed）→ 已有首次成就？；已有首次成就？ （否；t=10）→ 授予首枚成就，記日期 10；已有首次成就？ （是；重送或 t=20 完成另一筆）→ 保留首次成就與原日期。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [issue-achievement.ts](issue-achievement.ts) · [相關測試](../../../../../tests/integration/issue-achievement.test.ts)

## 施工順序

## 待核對

- [ ] 重送達成事件時核對首次紀錄，附操作與測試路徑。
