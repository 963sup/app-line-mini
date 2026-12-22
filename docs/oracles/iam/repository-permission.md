# IAM 有效角色與 Repository 操作政策

## Purpose

防止將失效、外域或僅能看摘要的證據當成完整庫權限，並保留仍有效的獨立授權。

```ts
repositoryTeamIncarnations(owner, user, account, filter) // → no grants from a foreign roster
effectiveRepositoryPermission(repo, user, revokedFacts) // → only surviving independent grants
canReadPublicRepositorySummary(privateRepo) // → false
```

## Scope

從當前 Account 快照解析團隊世代，再驗證使用者的授權來源、最高角色、各項操作與讀取入口。

## Laws

### IAM-REPO-TEAM-01

只有來源名冊內的成員能使用同一作用域的團隊與連結。指定團隊須從直接成員資格出發。僅完整、無循環的組織階層能帶入祖先授權。

### IAM-REPO-ACCESS-01

每次依當前有效來源取最高角色。封存停用分流、寫入與維護。具名或公開摘要不提供完整讀權，企業內部讀權須核對本人、企業與歸屬版本。

## Authority

IAM Relationship 提供有效角色，Repository 依來源狀態決定摘要及操作。角色矩陣分開描述管理存取、內容讀取及封存限制。

## Invariants

外域名冊、舊團隊世代與錯誤企業資格不得提升權限。管理角色不等同於擁有者。僅有團隊祖先授權不構成直接成員資格。

## State Transitions

同一使用者依序經歷成員移除、重新加入、團隊重建、撤銷直接角色、封存與解除封存。重播以當期快照重新判定。

## Edge Cases

缺少名冊、跨組織同名團隊、無世代的舊團隊、斷鏈、循環、外部協作者、不同企業與公開摘要。

## Counterexamples

校準遺失團隊世代的觀測與無授權卻回傳完整讀權的觀測。失效來源不得蓋過仍有效的直接角色。

## Known Limitations

使用合成的領域快照，未驗證資料庫原子性、身分驗證及來源快照的讀取流程。

## Unresolved Design Decisions

本次權限契約範圍內無未決事項。
