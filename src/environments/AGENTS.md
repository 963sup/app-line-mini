# environments

- **Responsibility**　集中讀取環境設定。
- **Ownership**　服務端 key、Vite 公開設定、必填檢查。
- **Boundary**　只解讀環境配置，禁止依賴業務層或在設定讀取時執行業務操作。
- **Dependencies**　依[架構矩陣](../../docs/development/architecture.md#靜態依賴)及 [Environments 依賴白名單](README.md#依賴白名單)，僅用平台環境與必要驗證工具。
- **Public API**　server.server.ts、required-env.server.ts、client.browser.ts、line.ts。
- **Placement**　應用的部署環境值集中本層，測試與 CLI 的啟動設定由各自入口管理。
- **Naming**　沿用部署設定名稱。
- **Runtime**　VITE_ 只收已公開值，憑證留在 Server。
- **Verification**　`pnpm typecheck` 並按變更驗證缺少必要值、Emulator 模式與建置環境分界。

- **Invariants**　LINE 的公開入口與 Channel 對應由 line.ts 維護。憑證由各環境注入。
- **MUST** 環境設定、公開入口或憑證邊界變更時，查 [README](README.md) 的對應規則。
- **MUST** 公開設定與特權設定分離；不得將服務端憑證加入 VITE_ 或公開入口。新增或改名設定須核對實際消費者、部署配置及缺值、Bundle 與隔離環境驗收。
