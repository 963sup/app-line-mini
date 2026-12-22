# 預算餘額與世代回收

## Purpose

預算餘額與世代回收。避免忽略已消耗額度。

```ts
isValidCapacity({ capacity: 5, allocated: 4, consumed: 2 }) // → false
planBudgetChange(budget, reclaim, next, nextParent) // → rejects stale or excessive reclaim
```

## Scope

容量有效性、摘要與既有庫預算的歷史回收。

## Laws

### RES-BUD-01

容量及各項占用必須為非負安全整數，合計不得超額。回收不得超過剩餘額度，限同世代且父子版次相符，成功時兩側同額減少並各推進一版。

## Authority

RES-BUD-01 依據 [來源契約](../../../docs/domain/resource.model.md#domain-financial-model)。

## Invariants

容量及各項占用必須為非負安全整數，合計不得超額。

## State Transitions

回收前後保留消耗與下游承諾。過期父版重送應衝突。

## Edge Cases

剛好收回剩餘額度、完全耗盡、承諾超額、零容量。

## Counterexamples

校準刻意模擬忽略已消耗額度，應由 RES-BUD-01 捕獲。

## Known Limitations

未涵蓋費率、收據保存、授權或 Firestore 原子提交。

## Unresolved Design Decisions

本範圍沒有待決政策。
