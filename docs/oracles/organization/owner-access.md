# 名冊投影與資源管理權

## Purpose

名冊投影與資源管理權。避免繼承成員取得管理權。

```ts
effectiveMembership(source, parent) // → direct roster plus valid inherited membership
evaluateResourceOwnerAccess('u', id, facts) // → inherited membership cannot restore old direct-owner authority
```

## Scope

從有效成員投影到個人與組織資源的 Owner 查權。

## Laws

### IAM-AUTH-01

組織資格取直接名冊與有效企業團隊來源的聯集。只有直接在籍且受指派者能管理。每次讀取須反映當前帳戶與版本，繼承不得復活舊 Owner。

## Authority

IAM-AUTH-01 依據 [來源契約](../../../docs/domain/organization.model.md#model)。

## Invariants

組織資格取直接名冊與有效企業團隊來源的聯集。

## State Transitions

撤銷指派後降為普通成員，最後來源消失後不得取得資源資格。

## Edge Cases

撤權、繼承與最後來源消失、重新加入與再次授權，以及團隊路徑冒用組織識別。

## Counterexamples

校準刻意模擬繼承成員取得管理權，應由 IAM-AUTH-01 捕獲。

## Known Limitations

直接名冊寫入、團隊管理與庫內角色另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
