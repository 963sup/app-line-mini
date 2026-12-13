# Architecture Verification

此目錄將現行架構中可由語法、依賴圖、檔案及契約確定的約束轉為可執行檢查。其權威來自 [現行架構](../../docs/development/architecture.md)、各層 README 與適用 AGENTS.md。

| 位置                                                                                                                                                                 | 責任                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [architecture.ts](architecture.ts)                                                                                                                                   | AST 語意、安置、平台邊界及 dependency-cruiser 圖譜驗收                                                                      |
| [module-graph.ts](module-graph.ts)                                                                                                                                   | AST 匯入語法、傳遞載入與 Context 聚合檢查                                                                                           |
| [bootstrap-transaction-baseline.json](bootstrap-transaction-baseline.json)                                                                                           | 已存在的 Bootstrap 原生交易呼叫遷移基線（按檔案及 AST 辨識的呼叫數）；不得新增或擴張，移除呼叫須同步刪減 |
| [context-boundaries.ts](context-boundaries.ts)                                                                                                                       | 集合所有權與查詢鍵                                                                                       |
| [instruction-chain.ts](instruction-chain.ts)                                                                                                                         | AGENTS 指令鏈、引用及容量                                                                                |
| [boundaries.test.mjs](boundaries.test.mjs)、[source-ast.test.mjs](source-ast.test.mjs)                                                                               | 正反例與語法辨識                                                                                         |
| [operation-contracts.test.mjs](operation-contracts.test.mjs)、[scaffold-operation.test.mjs](scaffold-operation.test.mjs)                                             | 操作契約及生成驗證器的案例                                                                               |
| [resource-model-spec.test.mjs](resource-model-spec.test.mjs)、[lifecycle.test.mjs](lifecycle.test.mjs)、[verification-suites.test.mjs](verification-suites.test.mjs) | 模型規格、生命週期及套件治理                                                                             |

從根目錄執行 `pnpm check:architecture`（含契約檢查），依失敗階段選擇獨立命令。規則變更先建立最小正反例，檢查誤報與漏報；不因既有違規而放寬來源邊界。AST 可查結構，不取代執行期授權、交易及業務語意驗收。

[指令鏈測試](instruction-chain.test.mjs) · [AST 指南](../../docs/development/ast.md) · `AGENTS.md`
