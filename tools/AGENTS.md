# 本機開發工具

- **Responsibility**　管理本機開發環境啟動。
- **Ownership**　LINE 工作區與 Worker 啟動器。
- **Boundary**　模擬與真機環境由明確模式選擇。
- **Dependencies**　LINE 工具鏈、Firebase Emulator 與測試頻道。
- **Public API**　`pnpm dev:vite`、`pnpm dev:worker` 及 `--real`。
- **Placement**　開發啟動流程在 `line/`，產品用例在 src。
- **Naming**　依開發服務及啟動模式命名。
- **Runtime**　本機 Node 子程序與選定環境。
- **Verification**　依[LINE 開發指南](../docs/development/line.md)核對預設模式、真機模式及子程序失敗退出。

- **MUST** 維護 LINE 啟動器時，讓預設模式驗證本機 Emulator 與模擬器。使用 `--real` 時，先核對專用開發專案及 LINE Bot 身分，再啟動服務。[LINE 啟動器](line/dev.ts)
- **MUST NOT** 在模擬器缺失時自動切換至真實服務，或以正式 MINI App、Firebase 專案或儲存桶代替開發資源。

- **MUST** 工具接線、公開指令或執行環境變更時查 [README](README.md) 相關章節。
