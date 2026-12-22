# 企業邀請與移轉

## Purpose

防止使用已撤銷的同意或單邊移轉權限改變組織歸屬。

```ts
decideAdmission('admin', staleTransfer, organization, destination, source) // → no committed transfer
retainedApprovals(organization, currentRoster) // → former owner approvals removed
```

## Scope

組織版本、直接 Owner 資格及歸附補丁。

## Laws

### IAM-ADMIT-01

同意者須持續為組織 Owner。移轉需雙企業 Owner。舊版本不能提交，成功須清除舊連結與邀請。

## Authority

[組織模型](../../../docs/domain/organization.model.md#model)

## Invariants

不符合條件時不產生補丁。

## State Transitions

同意後撤權與復職、確認加入、跨企業移轉。

## Edge Cases

兩端資格不一致及舊版本。

## Counterexamples

撤權復職後沿用舊同意。

## Known Limitations

持久化的競爭提交由 Playwright 測試。

## Unresolved Design Decisions

無。
