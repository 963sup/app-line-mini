# Operation Tooling

既有 Operation 腳手架與清冊驗證工具。以來源契約、正式路由與具名操作為輸入，不生成推測性的業務規則。

| 檔案                                                         | 責任                                      |
| ------------------------------------------------------------ | ----------------------------------------- |
| [operation-scaffold.ts](operation-scaffold.ts)               | 建立或擴充具名 HTTP/RPC 接線及契約測試    |
| [operation-contracts.ts](operation-contracts.ts)             | 檢查 Operation ID、Schema、正式入口及清冊 |
| [operation-reference.ts](operation-reference.ts) | 以 TypeDoc 生成 Operation 型別參考 |
| [operation-api-route-table.ts](operation-api-route-table.ts) | 生成與核對 API 路由對照表                 |

具名入口（從根目錄執行）：`pnpm scaffold:operation`、`pnpm check:contracts`、`pnpm docs:reference`、`pnpm docs:api`、`pnpm check:api-docs`。建立前依 [Operation 開發指南](../../docs/development/operations.md) 使用 dry-run 核對來源、資源、意圖、傳輸及目標路徑；生成初始接線不等於業務用例已完成。

[來源協定](../../src/core/operation/README.md) · `AGENTS.md` · [Scaffold 測試](../../tests/architecture/scaffold-operation.test.mjs) · [契約檢查測試](../../tests/architecture/operation-contracts.test.mjs)
