# Codex 專案設定

- **Responsibility**　管理專案共用 Codex 設定。
- **Ownership**　`config.toml`、`hooks.json` 與 MCP 接線。
- **Boundary**　設定能力及權限依官方 schema 與實際執行環境核對。
- **Dependencies**　專案鎖定 CLI、官方 MCP 與可用技能。
- **Public API**　Codex 讀取的設定鍵與 hook 事件。
- **Placement**　共用設定放本層，個人憑證由環境注入。
- **Naming**　沿用 Codex 官方鍵及 MCP server 名稱。
- **Runtime**　區分本機 CLI、桌面與 Cloud。
- **Verification**　依[官方文件指南](../docs/development/openai-docs.md)核對 schema、CLI 解析及目標環境事件。

此目錄保存儲存庫共用的 Codex 設定。

- **MUST** 修改 `config.toml` 時，核對 Codex 支援的鍵、設定作用域與儲存庫相對路徑。
- **MUST** 新增雲端 MCP 前，確認服務、官方端點、任務與權限範圍。
- **MUST NOT** 將個人權杖、機器專屬絕對路徑或私人帳戶設定寫入共用設定。
- **MUST** 修改 hook 時區分本機 CLI 與 Cloud 的執行能力。驗收自動觸發須觀察目標執行環境的事件；手動執行 Intent 僅驗證 CLI 可用。[專案 hook](hooks.json)
- **MUST NOT** 把 Cloud 任務的必要驗收只放在專案 command hook；相關檢查須能透過專案命令執行。

- **MUST** 配置、MCP 或 Hook 行為變更時查 [README](README.md) 的相關章節；以目標執行環境實際事件驗證，不以清冊注入或命令記錄代替技能載入。
