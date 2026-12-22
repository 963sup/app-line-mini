# 企業團隊的單庫授權與解除連結

## Purpose

驗證企業團隊能取得組織追加的角色，且失效後不影響其他授權。

```ts
effectiveRepositoryPermission(repository, 'u', unlinkedFacts) // → independent direct role remains, detached enterprise source absent
repositoryTeamIncarnations(ownerId, uid, rebuiltTeamFacts) // → current generation only
```

## Scope

IAM 當前資格、儲存庫授權目錄、單庫角色與授權世代。

## Laws

### REPO-ET-01

同企業已連結團隊的有效成員可取得單庫追加角色，其他團隊或失效名冊不得貢獻資格。

### REPO-ET-02

解除連結立即停止該來源，保留獨立直接角色。重新連結或重建團隊不恢復舊授權。

## Authority

REPO-ET-01 依據 [GitHub Enterprise teams](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams)。
REPO-ET-02 依據 [RG-01、RG-04、RG-05](../../../src/contexts/domain-map.md) 與 [IAM 模型](../../../docs/domain/iam.model.md#model)。

## Invariants

團隊來源、組織連結、成員名冊及授權世代必須同時有效。

## State Transitions

連結、授權、解除、重新連結或重建後重讀原授權。

## Edge Cases

無本地團隊、基礎權限為 none、來源錯誤、直接成員仍在。

## Counterexamples

忽略企業團隊的 write，或解除連結後殘留 write。

## Known Limitations

驗證領域快照。持久化與 HTTP 契約另由整合測試驗證。

## Unresolved Design Decisions

企業強制角色與跨企業移轉政策不在本次範圍。
