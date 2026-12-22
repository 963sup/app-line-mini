# 帳戶與團隊目錄資格

## Purpose

確保目錄只顯示本人有效的帳戶與團隊。

```ts
canEnterTeam('u', selected, owner, roster) // → false when the user is absent from the team roster
listMyAccounts('u', { accountId: org }, ports) // → selected account must have membership evidence
```

## Scope

從私人帳戶的請求及回傳身分、名冊證據到帳戶選取及企業連結團隊。

## Laws

### IAM-DIR-01

選取帳戶需要本人證據。團隊需同時在選定帳戶、來源帳戶與團隊名冊。額外篩選只能縮小集合。

## Authority

[目錄資格](../../../docs/domain/organization.model.md#model)

## Invariants

拒絕選取時不得查詢團隊。來源帳戶與選定帳戶獨立驗證。

## State Transitions

加入、撤銷各層資格、重新加入及額外拒絕。

## Edge Cases

他人名冊、空團隊、企業連結及允許全部的回呼。

## Counterexamples

校準加入無資格的團隊與錯置的私人帳戶。

## Known Limitations

以替代讀取驗證 IAM 查詢。資料庫快照隔離另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
