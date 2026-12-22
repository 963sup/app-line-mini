# 程式片段 · 不變量與驗收

驗收反例：以另一位使用者讀取公開片段，再確認不可修改。

[模組清冊](README.md) · [領域模型](gist.model.md) · [不變量](gist.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

## 決策條件

- **MUST** The per-user library owns publication, visibility, capacity and revision. Identity and profile existence come from the current account.
- **MUST NOT** infer eligibility from an identifier, a cached projection or an old receipt.
- **SHOULD** Exercise stale intent, conflicting writes and replay. Reject stale edit or delete, missing records and a thirty-first creation. A full library still accepts deletion.

<a id="ports"></a>

## 契約與驗收

account.gist.* via the existing IAM RPC and account bootstrap. accountGistLibraries stays keyed by UID. Read users and the library together. Profile deletion stages library deletion in its current transaction.

Only the owner sees private entries. Order visible entries by descending update time.

| 能力與用例   | 操作者、資源、授權及狀態效果                                                                | 模型／用例、入口或 Port                                                                                                                                                     | Adapter／組裝與驗收                                                                                        |
| ------------ | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 個人 Gist 庫 | 已登入者依 owner 查可見項目；本人在版本與容量限制內建立、編輯、刪除。私人內容只對本人可見。 | [manage-gists](../../src/contexts/collaboration/application/gist-manage-gists.command.ts) · [契約](../../src/contexts/collaboration/contracts/gist-gists-gists.contract.ts) | [接線](../../src/contexts/collaboration/adapters/outbound/persistence/gist/firestore/gist-gists.server.ts) |

## Publication

- **MUST** Reject stale edit or delete, missing records and a thirty-first creation. A full library still accepts deletion.
- **MUST NOT** depend on another context’s domain.
- **SHOULD** Test denial and successful transitions from the same source state.

## Personal resource library

- **MUST** Check the read scope for non-owners.
