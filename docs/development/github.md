# GitHub

用 GitHub 查閱遠端提交、議題、PR、檢查結果與工作流程。專案連線至 GitHub 官方遠端 MCP，憑證來自 `GITHUB_PAT_TOKEN`。可用工具取決於服務回傳與身分權限。

## 操作規格

- 依根層規則使用既有獲授權目標分支直接提交，不自行建立分支或 PR（含 Draft）。遇到分支保護或推送衝突時停止並回報，不繞過保護、不強制推送。只有使用者明確授權才建立分支或 PR。
- 先確認儲存庫、目標分支、基準及適用的 PR head SHA，本機用 `git rev-parse HEAD`、`git status --short` 和 `git diff` 核對提交與未提交差異。
- 查 CI 時核對檢查對應的 SHA 與工作流程執行記錄。失敗時讀取首個出錯的 job 和 step。若找不到執行記錄，從工作流程的事件、分支與路徑條件判斷是否應觸發。
- 調整工作流程時，以執行環境的 workflow YAML 核對事件、job 條件及權限。現有工作流程的用途及正式發布邊界見 [GitHub 專案設定](../../.github/README.md#公開入口)。驗收記錄需包含 SHA、執行連結及相關 job 狀態。

[MCP 設定](../../.codex/config.toml) · [Rich Menu 工作流程](../../.github/workflows/rich-menu.yml) · [GitHub MCP Server](https://github.com/github/github-mcp-server) · [GitHub Actions 工作流程語法](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
