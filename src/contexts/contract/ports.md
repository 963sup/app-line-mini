# Contract 操作、契約與驗收

正式 RPC 解析輸入，Bootstrap 注入來源授權與持久化 Port。Reader 在同一唯讀交易驗證完整庫讀權並讀取合約。詳情的基準歷史、工作追溯及當下可見的 Issue 來自同一快照。無權或資源不存在回 `not-found`，可讀空庫回空清單。Writer 在交易內提供 prior、current、evidenceExists、append。寫入衝突後查原意圖收據，過期版本須重讀基準。現行登錄、修訂及追溯用例沒有發布履約驗收事件。[讀取 Port](application/ports/out/contract/read-contracts.ts) · [交易接線](../../bootstrap/dependencies/contract/firestore/contract.server.ts)

| 能力與用例       | 操作者、資源、授權及狀態效果                                                                       | 模型／用例、入口或 Port                                                                                                                                | Adapter／組裝與驗收                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 登錄或修訂基準   | 具庫管理資格者輸入固定版次證據、有效標的與 requestId；原請求可重讀，過期合約版次及換內容重送拒絕。 | [write-contract](application/commands/contract/write-contract.ts) · [契約](application/ports/out/contract/write-contract.ts)                           | [接線](../../bootstrap/dependencies/contract/firestore/contract.server.ts) · [驗收](tests/integration/contract/write-contract.test.ts)         |
| 讀現行與歷史     | 在可讀庫依 contractId 取歷史與當下可見追溯，清單與詳情各按請求選取。                               | [read-contracts](application/queries/contract/read-contracts.ts) · [契約](contracts/operations/contract/read-contracts.contract.ts)                       | [接線](../../bootstrap/operations/contract/contract/read-contracts.server.ts) · [驗收](tests/application/contract/read-contracts.test.ts)      |
| 管理標的工作追溯 | 管理者依 itemId 與同庫 issueNumber 連結或解除，保留兩端與歷史；封存限制異動。                      | [manage-issue-traces](application/commands/issue-trace/manage-issue-traces.ts) · [契約](contracts/operations/issue-trace/manage-issue-traces.input.ts) | [接線](../../bootstrap/dependencies/contract/firestore/contract.server.ts) · [驗收](tests/integration/issue-trace/manage-issue-traces.test.ts) |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**跨模組驗收。** 對同一標的解除 Trace 前後比較基準歷史。再對已引用的檔案上傳新版，原基準仍解析原 revisionId。這分別驗證可變的工作關係與固定的證據引用。[關係](tests/integration/issue-trace/manage-issue-traces.test.ts) · [基準](tests/integration/contract/write-contract.test.ts)

**模組接線。** [登錄及追加命令](application/commands/contract/write-contract.ts)把來源證據驗證、基準寫入與請求收據交給既有 [ContractWriter](application/ports/out/contract/write-contract.ts) 交易。[Issue Trace Port](application/ports/out/issue-trace/manage-issue-traces.ts)維護明確配對，讀取仍需來源授權。
