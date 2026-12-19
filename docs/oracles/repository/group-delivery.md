# 群組派送的來源庫資格

## Purpose

群組派送的來源庫資格。避免私有庫通過派送檢查。

## Scope

Issue 關閉通知入列及送出前共用的庫條件。

## Laws

### REPO-GROUP-01

只有公開且未封存的來源庫符合群組派送的庫條件。變更可見性或封存後，下一次判定立即反映變更。

## Authority

REPO-GROUP-01 依據 [來源契約](../../../src/contexts/collaboration/repository/CONTEXT.md)。

## Invariants

只有公開且未封存的來源庫符合群組派送的庫條件。

## State Transitions

公開 → 私有 → 公開但封存 → 解封，只有首尾符合。

## Edge Cases

公開轉私有與封存。

## Counterexamples

校準刻意模擬私有庫通過派送檢查，應由 REPO-GROUP-01 捕獲。

## Known Limitations

綁定、在席、能力與 LINE 實際送達另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
