# 庫授權的團隊世代與提交資格

## Purpose

庫授權的團隊世代與提交資格。避免移轉後舊世代仍然可以讀取。

```ts
acceptsRepositoryScope(expected, actual, role) // → false on scope or generation mismatch
repositoryTeamChange(ownerId, 't', version, team, membership) // → current team generation and affected roster
```

## Scope

管理清單、成員影響範圍、授權替換、重送、移除及庫操作的提交資格。

## Laws

### REPO-TEAM-01

團隊授權只屬於同帳戶的指定團隊世代，重建後舊授權失效且舊撤銷不影響新授權。管理清單與受影響名冊均依當前世代判定，提交時重驗指定角色、Owner 與所要求版本。

## Authority

REPO-TEAM-01 依據 [來源契約](../../../docs/domain/repository.invariants.md#domain-repository-rules)。

## Invariants

團隊授權只屬於同帳戶的指定團隊世代，重建後舊授權失效且舊撤銷不影響新授權。

## State Transitions

授權 → 團隊重建 → 新授權 → 舊撤銷重送 → 撤銷新授權。封存允許移除既有權限。

## Edge Cases

移轉後舊版拒絕、零版與無權限、角色分離。

## Counterexamples

校準刻意模擬移轉後舊世代仍然可以讀取，應由 REPO-TEAM-01 捕獲。

## Known Limitations

以已讀取的 IAM 快照與角色事實驗證，不驗證快照隔離或實際寫入。

## Unresolved Design Decisions

本範圍沒有待決政策。
