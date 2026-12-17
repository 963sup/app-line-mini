# repository / daily-digest · 每日摘要 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[prepare-conversation-operation.ts](../../application/commands/conversation/prepare-conversation-operation.ts)、[scheduled-digest.ts](../../application/commands/conversation/scheduled-digest.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

- 政策持有人 → 摘要政策：於 UTC 03 點訂閱，政策有效至次日窗口後
- 摘要政策 → 排程：首次排程為次日 UTC 03 點
- 適用時：落後一版且設定一致的重送
  - 政策持有人 → 摘要政策：重送設定
  - 摘要政策 → 政策持有人：成功，無新寫入
- 政策持有人 → 摘要政策：取消並清除訂閱
- 排程 → 摘要政策：到期前重驗
- 摘要政策 → 排程：停止派送，不保證撤回已送摘要

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [digest-subscription.ts](digest-subscription.ts) · [相關測試](../../tests/domain/conversation/digest-subscription.test.ts)

## 施工順序

## 待核對

- [ ] 取消訂閱後檢查下一個摘要窗口，附操作與測試路徑。
