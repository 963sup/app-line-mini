# Integration Verification

[現行架構 · 變更與驗收](../../docs/development/architecture.md#變更與驗收)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[隔離 Emulator 或外部協定模擬，禁用正式資料] --> B[正式服務端入口與來源用例]
    B --> C[跨域交易及持久化]
    B --> D[授權與重送]
    B --> E[可靠交付]
```

| 代表案例                                                                                                                                                             | 驗收目的                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| [atomic-operation-contracts.test.ts](atomic-operation-contracts.test.ts)、[source-business-operation-contracts.test.ts](source-business-operation-contracts.test.ts) | 具名操作、結果及來源約束 |
| [context-activation.test.ts](context-activation.test.ts)、[resource-lifecycle.test.ts](resource-lifecycle.test.ts)                                                   | 領域生效及生命週期       |
| [ownership.test.ts](ownership.test.ts)、[team-membership.test.ts](team-membership.test.ts)、[repository-named-access.test.ts](repository-named-access.test.ts)       | 所有權、授權及撤權       |
| [retry-repository-events.test.ts](retry-repository-events.test.ts)、[worker.test.ts](worker.test.ts)                                                                 | 重送與交付               |
| [line-conversation.test.ts](line-conversation.test.ts)、[webhook.test.ts](webhook.test.ts)                                                                           | LINE 來源及傳輸邊界      |
| [client-bundle.ts](client-bundle.ts)                                                                                                                                 | 瀏覽器產物隔離           |

從根目錄依 [驗收指南](../../docs/development/workflow/pnpm.md) 選擇定向案例與正式入口；完整整合套件為 `pnpm test:integration`。本域內聚案例可位於來源 Context 的 tests；跨域、共同交易與端到端服務協作在此安置。驗證實際持久結果及適用的失敗後狀態。

[作用域規則](AGENTS.md) · [測試支援](../support/) · [Firebase 驗收](../../docs/development/integrations/firebase.md)

## 正式 HTTP／RPC 驗收

- [account-session](account-session.spec.ts)：Session 解析、身分隔離與拒絕結果。
- [line-group-bindings](line-group-bindings.spec.ts) 驗證六種資源的群組綁定、身分比對、撤權、重建與異動紀錄。設定頁導覽及失效後的畫面更新由 [LINE E2E](../e2e/line-group-notifications.spec.ts) 驗證。
- [resource-lifecycle](resource-lifecycle.spec.ts)：正式 HTTP 資源生命週期及重送。
- [operation-contracts](operation-contracts.spec.ts)：正式 TanStack Server Function 與 HTTP 的一致性；僅 RPC 編譯接線需要瀏覽器執行。

以上 `.spec.ts` 由根 Playwright 設定發現，不屬於 Node 純測試或 Emulator 測試清冊。可用 `pnpm test:api` 定向執行；完整主套件仍由 `pnpm test:playwright` 涵蓋。

- [issue-project-contracts](issue-project-contracts.spec.ts)：跨所有者的正式 HTTP／RPC 授權、版本及重送，不重走 UI 協作旅程。
