# 帳戶及團隊網址資格

## Purpose

限制可用於解析的名稱與團隊世代，防止不同帳戶的名冊互相補足資格。

```ts
canResolveUsername(viewer, organization, facts) // → false without current membership
teamAddressGeneration('u', org, 't', account, 'resolve') // → current generation only for a matching team and eligible subject
```

## Scope

個人及組織名稱的讀取資格，企業與組織團隊的當前網址世代。

## Laws

### ORG-ADDR-01

公開個人名稱需有檢視者，組織名稱需現有成員。團隊網址的帳戶、完整團隊身分及有效資格必須同源，僅回傳該團隊當前世代。

## Authority

[公開名稱與網址](../../../docs/domain/organization.model.md#domain-username-cases)

## Invariants

團隊解析需同時具有帳戶與團隊成員資格。企業管理查閱與更名依有效直接 Owner 判定。組織團隊更名由組織 Owner 或當前維護者執行。不得修改輸入。

## State Transitions

以不同快照比較重新建立、成員撤銷及管理資格變更。

## Edge Cases

缺少來源、持有當前世代的維護者、錯誤的帳戶或識別碼、同名不同來源。

## Counterexamples

以其他帳戶提供的名冊取得網址。失去成員資格的 Owner 仍可使用舊團隊。

## Known Limitations

不驗證上游身分、管理者入口、別名反查、跨來源快照或交易提交。

## Unresolved Design Decisions

本判定範圍內無待決政策。
