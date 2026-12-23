# 名稱管理的主體與即時資格

## Purpose

管理頁讀取與名稱異動共用 managedUsername。管理者能取回現名及版本，別名可見性不足以取得管理權。

```ts
managedUsername(actor, target, store, limit) // → no write when the actor is no longer a direct owner or the additional restriction denies
```

## Scope

每次查詢、申領或重試在當次來源快照核對主體與目標。觀察資格服務交付的名稱狀態及未獲准的帳戶讀取。

## Laws

### ORG-NAME-01

個人名稱限仍存在的本人管理。組織名稱限仍存在且同時在直接名冊與直接擁有者名單的主體管理。額外限制只能縮小資格。

### ORG-INITIAL-ADDRESS-01

Initial child names normalize whitespace and bind the exact generation.

## Authority

[組織名冊與名稱保留](../../../docs/domain/organization.model.md#model) 與 [網址管理條件](../../../docs/domain/organization.model.md#domain-username-cases)。

## Invariants

管理查詢只交付當前目標的狀態。別人的個人帳戶、已刪除的主體及失效的直接指派不得暴露管理資料。

## State Transitions

比較名冊撤權、主體消失與額外限縮前後的快照。受理未命名帳戶的首次申領。

## Edge Cases

同名冊但未受指派、僅殘留指派、遺失來源、個人名稱未設定。

## Counterexamples

公開可讀誤當可管理。寬鬆回呼復活撤銷的權力。

## Known Limitations

以記憶體帳戶埠提供快照，名稱競爭、重播收據與交易提交須另驗。

## Unresolved Design Decisions

本範圍無待決政策。
