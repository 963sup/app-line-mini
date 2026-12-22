# 團隊撤權與版本競爭

## Purpose

團隊撤權與版本競爭。避免維護者可自行指派角色。

```ts
changeTeamMembership('u', { ...remove, userId: 'm', expectedVersion: 4 }, store) // → removing an authorized team member also removes their maintainer role
changeTeamMembership('u', staleCommand, store) // → no successful change
```

## Scope

以組織團隊名冊檢查指令回應、條件寫入及撤銷後再次操作。

## Laws

### IAM-MEM-01

直接 Owner 可調整既有成員角色，團隊維護者只能管理本團隊成員。撤銷成員同步移除其維護權。版本過期或競爭失敗不得回報成功。

## Authority

IAM-MEM-01 依據 [來源契約](../../../docs/domain/organization.model.md#model)。

## Invariants

直接 Owner 可調整既有成員角色，團隊維護者只能管理本團隊成員。

## State Transitions

撤銷後以被撤銷者的身分重試必須拒絕。並行競爭落敗時不提交名冊。

## Edge Cases

維護者指派角色、撤權後重試及以團隊路徑代替帳戶。

## Counterexamples

校準刻意模擬維護者可自行指派角色，應由 IAM-MEM-01 捕獲。

## Known Limitations

合成 Store 模擬版本競爭，不代表 Firestore 實際同時提交。

## Unresolved Design Decisions

本範圍沒有待決政策。
