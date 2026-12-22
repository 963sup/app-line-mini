# 重試與交易範圍隔離

## Purpose

重試與交易範圍隔離。避免中止後仍可解析交易。

```ts
withFirestoreTransactionScope(db, tx, work) // → shares the active attempt scope for the same database
firestoreTransaction(expiredScope) // → rejects an already completed attempt
```

## Scope

以不連線的物件代表原生交易與資料庫，檢查作用期、重試與外部交易。

## Laws

### TX-SCOPE-01

每次原生交易回呼建立新範圍，同庫巢狀作業共用該範圍，跨庫或重複根回呼拒絕。成功與失敗結束後舊範圍皆失效。

## Authority

TX-SCOPE-01 依據 [來源契約](../../../src/infrastructure/integrations/firebase-admin/AGENTS.md)。

## Invariants

每次原生交易回呼建立新範圍，同庫巢狀作業共用該範圍，跨庫或重複根回呼拒絕。

## State Transitions

中止 → 同一交易物件重試 → 成功，任何先前範圍都不能再解析。

## Edge Cases

中止後重試、連續成功。

## Counterexamples

校準刻意模擬中止後仍可解析交易，應由 TX-SCOPE-01 捕獲。

## Known Limitations

不代替 SDK 認證、真實提交、鎖與回滾驗證。

## Unresolved Design Decisions

本範圍沒有待決政策。
