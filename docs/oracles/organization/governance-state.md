# 治理帳戶初始狀態

## Purpose

確保企業與組織的建立者是首位直接 Owner。

```ts
initialGovernance('u') // → version 1, sole member and direct owner u, no name
```

## Scope

治理帳戶建立時交付持久化的名冊與版本。

## Laws

### IAM-ROOT-01

新帳戶版本為一，名冊與直接 Owner 各只有建立者。未提供名稱時不寫入名稱。

## Authority

[治理狀態](../../../docs/domain/organization.model.md#domain-account-cases)

## Invariants

組織必須在共享命名空間取得有效 Login，重名與保留字不可覆寫。兩份名冊獨立，建立另一帳戶不影響先前狀態。

## State Transitions

依序建立有名稱及無名稱的帳戶。

## Edge Cases

相同建立者、空名稱、略過名稱及不同建立者。

## Counterexamples

校準移除第一位直接 Owner。

## Known Limitations

不涵蓋提交前的建立資格與 Firestore 交易。

## Unresolved Design Decisions

本範圍沒有待決政策。
