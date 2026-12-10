# operations

- **Responsibility**　組裝具名操作。
- **Ownership**　操作底下的用例與 Port 接線。
- **Boundary**　每個傳輸接入同一具名用例，操作組裝不可成為新的業務事實所有者。
- **Dependencies**　用 Bootstrap 依賴、事件與公開用例。
- **Public API**　具名 .server.ts 操作。
- **Placement**　依 Context 與業務模組放置接線，跨域依賴提供者留在 `../dependencies`。
- **Naming**　沿用用例操作詞根。
- **Runtime**　Server。
- **Verification**　契約變更用 `pnpm check:contracts`（若已跑 check:architecture 則不重複）；受影響正式入口測試，核對操作者、輸入、結果與交易。
