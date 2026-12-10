# 0016 提醒的時間意圖與投遞由誰管理？

**已採納 · 2026-12-11。** 產品方向由本次使用者要求將前述設計寫入裁決而確認；本紀錄只採納責任與設計方向，不代表候選能力已啟用或已驗收，也不裁定尚未確認的角色政策。

## 裁決與理由

獨立 Reminder 的時間意圖、觸發時間及取消狀態由 Schedule 作為目標所有者；Notification 持有自身的訂閱、投遞與已讀等事實。具名自動化業務動作由 Automation 管理。
- 已有 Issue、Milestone、Contract 的期限由原 Context 持有，不為提醒複製期限權威。既有 Interaction 確認事項及摘要投遞設定維持現行所有權。
- 提醒到期只形成具名觸發意圖；實際投遞重查來源、提醒及接收者資格，取消、撤權或過期不應產生不當揭露。重送需具穩定識別及去重規則。
- 週期、時區、接收對象及執行權限按具體用例核定；不將所有技術定時工作歸入 Schedule。

## 生效條件與驗證方向

最小切片為一次性提醒、取消、到期及重送；實際交付需另核定 Scope、時區與投遞政策。關聯 [0002](../README.md#decision-0002)、[0013](../README.md#decision-0013)。

現行實作及所有權仍依來源章程；候選實施須依 [V2 架構](../../development/architecture-change-v2.md) 核定並同步生效規範。

[schedule 章程](../../../src/contexts/schedule/CONTEXT.md) · [notification 章程](../../../src/contexts/notification/CONTEXT.md) · [automation 章程](../../../src/contexts/automation/CONTEXT.md) · [Domain Map](../../../src/contexts/domain-map.md) · [決策索引](../README.md)
