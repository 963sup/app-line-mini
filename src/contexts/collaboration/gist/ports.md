# Published behavior

account.gist.* via the existing IAM RPC and account bootstrap. accountGistLibraries stays keyed by UID. Read users and the library together. Profile deletion stages library deletion in its current transaction.

Only the owner sees private entries. Order visible entries by descending update time.

[Operation inventory](../../../../docs/development/operations.md) · [Oracle evidence](../../../../docs/oracles/README.md)

| 能力與用例           | 操作者、資源、授權及狀態效果                                                                    | 模型／用例、入口或 Port                                                                                                                                                | Adapter／組裝與驗收                                                                                                                                                                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 個人 Gist 庫         | 已登入者依 owner 查可見項目；本人在版本與容量限制內建立、編輯、刪除。私人內容只對本人可見。     | [manage-gists](../application/gist-manage-gists.command.ts) · [契約](../contracts/gist-gists-gists.contract.ts)                                                       | [接線](../../../infrastructure/persistence/gist/firestore/gist-gists.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-gists-sponsors.test.ts)                                                                               |
