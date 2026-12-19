# 專案連結依目前歸屬判定

## Purpose

專案連結依目前歸屬判定。避免封存後仍允許連結。

## Scope

逐次比較歸屬與變更資格。

## Laws

### PRJ-LINK-01

只有存在、同 Owner 且未封存的庫能變更連結。封存不改變歸屬，移轉後須重新判定。

## Authority

PRJ-LINK-01 依據 [來源契約](../../../src/contexts/collaboration/project/domain/repository-link/AGENTS.md)。

## Invariants

只有存在、同 Owner 且未封存的庫能變更連結。

## State Transitions

同屬 → 封存 → 移轉 → 來源消失，每步重新讀取。

## Edge Cases

封存後移轉與刪除。

## Counterexamples

校準刻意模擬封存後仍允許連結，應由 PRJ-LINK-01 捕獲。

## Known Limitations

未涵蓋專案編輯者授權與持久化。

## Unresolved Design Decisions

本範圍沒有待決政策。
