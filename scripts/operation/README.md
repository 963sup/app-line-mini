# Operation Tooling

[現行架構 · 機械化驗收規則](../../docs/development/architecture.md#機械化驗收規則)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[來源契約] --> D[Operation 腳手架與清冊驗證]
    B[正式路由] --> D
    C[具名操作] --> D
    D --> E[不生成推測性的業務規則]
```

| 檔案                                                         | 責任                                      |
| ------------------------------------------------------------ | ----------------------------------------- |
| [operation-scaffold.ts](operation-scaffold.ts)               | 建立或擴充具名 HTTP/RPC 接線及契約測試    |
| [operation-contracts.ts](operation-contracts.ts)             | 檢查 Operation ID、Schema、正式入口及清冊 |
| [operation-api-route-table.ts](operation-api-route-table.ts) | 生成與核對 API 路由對照表                 |

具名入口（從根目錄執行）：`pnpm scaffold:operation`、`pnpm check:contracts`、`pnpm docs:api`、`pnpm check:api-docs`。建立前依 [Operation 開發指南](../../docs/development/operations.md) 使用 dry-run 核對來源、資源、意圖、傳輸及目標路徑；生成初始接線不等於業務用例已完成。

已移交的契約由 operation-contracts.ts 依來源契約相對路徑與動作核對，Scaffold 和清冊共用原傳輸目錄。新契約仍以當前來源 Context 決定 ID 和接線位置。

[來源協定](../../src/core/operation/README.md) · `AGENTS.md` · [Scaffold 測試](../../tests/architecture/scaffold-operation.test.mjs) · [契約檢查測試](../../tests/architecture/operation-contracts.test.mjs)
