# GitHub 專案設定

- **Responsibility**　管理 GitHub 儲存庫自動化。
- **Ownership**　工作流程與 GitHub 專用設定。
- **Boundary**　正式發布權限與未受信任輸入依下方限制。
- **Dependencies**　GitHub Actions、專案 CLI 與平台發布契約。
- **Public API**　由 GitHub 事件與 workflow inputs 接入。
- **Placement**　工作流程置於 `workflows/`。
- **Naming**　工作與步驟按驗收或發布用途命名。
- **Runtime**　GitHub Actions runner。
- **Verification**　依[GitHub 指南](../docs/development/github.md)核對觸發條件、權限、SHA 與檢查結果。

- **MUST** 依自動化工作實際需要設定權限。調整正式發布入口時，核對允許的分支、執行版本與先行驗收工作。[工作流程規則](workflows/AGENTS.md) · [Rich Menu 發布流程](workflows/rich-menu.yml)
- **MUST NOT** 讓未受信任的 PR 程式碼在可讀取正式憑證或具有發布權限的工作中執行。

- **MUST** 工作流程、權限或發布入口變更時查 [README](README.md) 的相應規範。
