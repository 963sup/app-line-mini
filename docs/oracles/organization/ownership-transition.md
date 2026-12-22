# 治理名冊與 Owner 異動

## Purpose

名冊變更不得自行授予管理權或移除最後有效 Owner。

```ts
changeOwnership(current, action, 'a', userId) // → no membership change from a non-owner
joinInvitedMembership(id, userId, version, ports) // → joining does not restore a revoked owner assignment
```

## Scope

帳戶異動服務、資格別名及邀請加入。同時觀察結果、版本與寫入意圖。

## Laws

### IAM-ROSTER-01

只有當前直接 Owner 可變更名冊與指派。異動以當前版本提交，重送不重寫。新增成員或接受邀請不能復活失效指派。

## Authority

[治理名冊](../../../docs/domain/organization.model.md#model)

## Invariants

至少一位在籍 Owner。轉移保留原成員，撤銷 Owner 不撤銷成員，移除成員同時清理其指派。

## State Transitions

新增、授予、撤銷、轉移、移除與重送。每步以獨立的已知快照重播。

## Edge Cases

錯誤作用域、過期版本、最後 Owner、失效指派、寫入衝突及拒絕回呼。

## Counterexamples

校準將最後 Owner 撤銷錯報為成功。

## Known Limitations

替代儲存埠驗證提交意圖，資料庫交易另驗。

## Unresolved Design Decisions

本範圍沒有待決政策。
