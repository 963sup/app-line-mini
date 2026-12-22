# 核銷披露與獨立審核

## Purpose

核銷披露與獨立審核。避免申請人自我核准。

```ts
readExpenseClaim(claim, unauthorizedAccess, exists) // → no claim
manageExpenseClaim(command, selfReviewAccess, store, exists) // → no review write
```

## Scope

從庫資格到案件讀取、申報重送、核准及駁回。

## Laws

### RES-EXP-01

只有在籍申請人或管理者可讀有效憑證案件。只有另一位有權管理者可審核未封存且版本相符的待審件。失效憑證只准駁回，拒絕與相同申報重送不得寫入。

## Authority

RES-EXP-01 依據 [來源契約](../../../docs/domain/resource.model.md#domain-financial-model)。

## Invariants

只有在籍申請人或管理者可讀有效憑證案件。

## State Transitions

待審轉為核准或駁回後再次審核必須衝突。

## Edge Cases

全部角色、版本、收據與終態。

## Counterexamples

校準刻意模擬申請人自我核准，應由 RES-EXP-01 捕獲。

## Known Limitations

合成交易提供角色與證據存在性，不驗證 IAM 實際取證或並發。

## Unresolved Design Decisions

本範圍沒有待決政策。
