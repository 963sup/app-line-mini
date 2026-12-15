# Architecture Verification

此目錄將現行架構中可由語法、依賴圖、檔案及契約確定的約束轉為可執行檢查。其權威來自 [現行架構](../../docs/development/architecture.md)、各層 README 與適用 AGENTS.md。

| 位置                                                                                                                                                                 | 責任                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [architecture.ts](architecture.ts)                                                                                                                                   | AST 語意、安置、平台邊界及 dependency-cruiser 圖譜驗收                                                   |
| [module-graph.ts](module-graph.ts)                                                                                                                                   | AST 匯入語法、傳遞載入與 Context 聚合檢查                                                                |
| [bootstrap-transaction-baseline.json](bootstrap-transaction-baseline.json)                                                                                           | 已存在的 Bootstrap 原生交易呼叫遷移基線（按檔案及 AST 辨識的呼叫數）；不得新增或擴張，移除呼叫須同步刪減 |
| [context-boundaries.ts](context-boundaries.ts)                                                                                                                       | 領域索引、模組目錄、集合所有權與查詢鍵                                                                   |
| [instruction-chain.ts](instruction-chain.ts)                                                                                                                         | AGENTS 指令鏈、引用及容量                                                                                |
| [boundaries.test.mjs](boundaries.test.mjs)、[source-ast.test.mjs](source-ast.test.mjs)                                                                               | 正反例與語法辨識                                                                                         |
| [operation-contracts.test.mjs](operation-contracts.test.mjs)、[scaffold-operation.test.mjs](scaffold-operation.test.mjs)                                             | 操作契約及生成驗證器的案例                                                                               |
| [resource-model-spec.test.mjs](resource-model-spec.test.mjs)、[lifecycle.test.mjs](lifecycle.test.mjs)、[verification-suites.test.mjs](verification-suites.test.mjs) | 模型規格、生命週期及套件治理                                                                             |

從根目錄執行 `pnpm check:architecture`（含契約檢查），依失敗階段選擇獨立命令。規則變更先建立最小正反例，檢查誤報與漏報；不因既有違規而放寬來源邊界。AST 可查結構，不取代執行期授權、交易及業務語意驗收。

[原生跨檔更名測試](rename.test.mjs) · [指令鏈測試](instruction-chain.test.mjs) · [AST 指南](../../docs/development/ast.md) · `AGENTS.md`

### Firestore 複合索引

`pnpm check:architecture` 透過 [索引檢查](firestore-indexes.ts) 讀取根目錄 `firebase.json` 指定的索引，對照 Admin SDK 集合查詢的等值前綴、範圍與排序。缺少直接匹配的索引時，依錯誤中的檔案、行號和欄位檢查能否共用既有排序，再決定是否新增索引。純等值及單欄查詢不要求複合索引。

掃描涵蓋可解析的字面值查詢鏈及直接自我賦值，無法推導所有條件分支、跨函式組裝、動態欄位、陣列或索引合併。這類查詢應補對應案例，例如 [通知篩選組合](source-ast.test.mjs)。Emulator 可驗證資料結果，實際索引可用性仍須在隔離的 Cloud Firestore 驗證。
