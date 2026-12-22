# 群組派送的來源庫資格

## Purpose

群組派送的來源庫資格。個人庫、私有庫及封存庫均不得通過派送檢查。

```ts
isRepositoryEligibleForGroupDelivery(publicOrganizationRepository) // → true when unarchived
isRepositoryEligibleForGroupDelivery(archivedRepository) // → false
isRepositoryEligibleForGroupDelivery(publicPersonalRepository) // → false
```

## Scope

Issue 關閉通知入列及送出前共用的庫條件。

## Laws

### REPO-GROUP-01

只有公開且未封存的組織庫符合群組派送的庫條件。變更歸屬、可見性或封存後，下一次判定立即反映變更。

## Authority

REPO-GROUP-01 依據[群組派送來源不變量](../../../docs/domain/repository.invariants.md#ports-7)。

## Invariants

只有公開且未封存的組織庫符合群組派送的庫條件。

## State Transitions

組織庫公開 → 私有 → 公開但封存 → 解封，只有首尾符合。個人庫即使公開且未封存仍不符合。

## Edge Cases

公開轉私有、封存及歸屬變更。

## Counterexamples

校準刻意模擬私有庫或個人公開庫通過派送檢查，應由 REPO-GROUP-01 捕獲。

## Known Limitations

綁定、在席、能力與 LINE 實際送達另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
