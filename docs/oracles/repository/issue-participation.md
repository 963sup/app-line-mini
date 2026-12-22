# Issue 指派與參與者

## Purpose

讓「指派給我」與參與者清單各自反映來源 Issue 的當前事實。

```ts
selectIssueView(issues, 'z', { view: 'assigned', term: '', closed: false }, 0) // → only currently assigned issues
listIssueParticipants(issue) // → unique nonempty author, current assignee and comment authors
```

## Scope

以已授權的 Issue 快照驗證指派篩選與參與者投影。

## Laws

### REPO-ISSUE-ACTORS-01

只有當前受派者符合指派篩選。作者、當前受派者與留言作者依非空識別碼去重排序。提及、過往受派及參與本身不構成指派。

## Authority

[Repository Issue](../../../docs/domain/repository.model.md#domain-issue-cases)

## Invariants

移除指派不會移除同一人的作者或留言身分。舊投影不能補造參與者。

## State Transitions

同一 Issue 依序指派、改派及解除。以相同編號的另一庫 Issue 檢查清單與計數。

## Edge Cases

缺作者、缺留言、空字串、重複留言及身分重疊。

## Counterexamples

作者仍參與但工作已改派，作者的指派清單應為空。

## Known Limitations

不證明來源授權、外部傳輸或 Firestore 提交。變異範圍限參與者與指派判定。

## Unresolved Design Decisions

本次沿用來源提供的留言作者範圍。
