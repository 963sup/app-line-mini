# 儲存庫擁有者公開關係

## Purpose

讓組織及個人所擁有的儲存庫共享公開帳號關係。

```ts
repositoryOwner(request, ownerId, login) // → complete seven account-relationship URLs for the public login
organizationRepositoryIdentity(request, ownerId, login, { id: 'repo', name: 'work' }) // → same account relationship URLs
```

## Scope

已核准公開的擁有者識別與 REST 儲存庫回應。

## Laws

### REPO-OWNER-PROJECTION-01

相同公開名稱的個人與組織必須具有完整且一致的七種帳號關係 URL。
組織保留其身分類型、穩定識別及組織管理入口。

### ORG-MEMBERSHIP-01

Membership resources preserve scoped addresses, public identities, role vocabularies and refusal details.

### REPO-PROJECTION-01

Directory summaries withhold history and viewer identity. Details require complete, valid history and distinguish publication from creation.

## Authority

[GitHub REST repositories](https://docs.github.com/en/rest/repos/repos)
與本地公開使用者和組織摘要契約。

## Invariants

公開名稱決定關係地址，穩定識別及帳號種類仍由來源帳號決定。

## State Transitions

名稱更改後使用新公開名稱，穩定識別保持不變。

## Edge Cases

不同主機、名稱大小寫與帳號種類。

## Counterexamples

組織儲存庫的建立及列表回應缺少七個帳號關係。

## Known Limitations

僅驗證已核准身分的回應投影，不驗證各關係端點是否存在或具有存取權。

## Unresolved Design Decisions

無。
