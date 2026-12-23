# 專案連結依目前歸屬判定

## Purpose

專案連結依目前歸屬判定。避免封存後仍允許連結。

```ts
canLinkRepository('a', archivedRepository) // → false
sharesProjectOwner('a', transferredRepository) // → false when the owner is now different
canLinkRepository('a', { ownerId: 'a', features: { projects: false } }) // → false
```

## Scope

逐次比較歸屬與變更資格。

## Laws

### PRJ-LINK-01

只有存在、同 Owner 且未封存的庫能變更連結。封存不改變歸屬，移轉後須重新判定。

## Authority

PRJ-LINK-01 依據 [來源契約](../../../docs/domain/project.invariants.md#domain-repository-link-rules)。

## Invariants

只有存在、同 Owner 且未封存的庫能變更連結。

## State Transitions

同屬 → 封存 → 移轉 → 來源消失，每步重新讀取。

## Edge Cases

封存後移轉與刪除。既有 Repository settings 契約停用 Projects 時禁止新增工作，
且不改變原歸屬；測試明確啟用、停用及未指定的狀態。

## Counterexamples

校準刻意模擬封存或停用 Projects 後仍允許連結，應由 PRJ-LINK-01 捕獲。

## Known Limitations

未涵蓋專案編輯者授權與持久化。

## Unresolved Design Decisions

本範圍沒有待決政策。
