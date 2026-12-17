# GitHub

在 Upstash Box 以既有 Git 連線抓取和推送提交。查閱議題、PR 與工作流程時，使用已授權的 GitHub 工具。GitHub MCP [按需啟用](codex.md#mcp-按需啟用)，須另行授權。

## CI 責任邊界

一個驗收命令回答一個可獨立重現的問題。Job 依共用環境、產物和權限分組。Workflow 負責觸發、依賴與彙總。正式發布使用獨立的 [Production Rich Menu](../../../.github/workflows/rich-menu.yml)，驗收流程不取得發布權限。

[Verification](../../../.github/workflows/verification.yml) 的現行分工如下。

<a id="diagram-01"></a>

```mermaid
flowchart TD
Run[Verification · 非 Draft 驗收] --> S[static] & E[e2e · 三個分片]
    S --> B[build] & I[integration] & F[firebase] & M[rich-menu]
    S & B & I & F & M & E --> R{regression 全部成功？}
    R -->|是| Pass[通過]
    R -->|否| Fail[查首個失敗或未完成的 Job]
```

| Job                       | 驗收範圍                                       | 邊界                                                               |
| ------------------------- | ---------------------------------------------- | ------------------------------------------------------------------ |
| `static`                  | 格式、Lint、API 清冊、架構與契約、純 Node 測試 | 共用快速檢查環境，失敗時依具名命令定位。純測試會執行程式碼。       |
| `build`                   | 應用建置、型別、Bundle、預覽冒煙與 Vercel 輸出 | Bundle 與預覽使用同輪產物。型別檢查可獨立重現，Vercel 輸出需另建。 |
| `integration`、`firebase` | 分別驗證 Node 整合與 Firebase 身分流程         | 各自使用隔離的 Emulator。                                          |
| `e2e`                     | Playwright 的瀏覽器、API 與端對端旅程          | 兩組共享案例互補分片，隔離案例另跑。                               |
| `rich-menu`               | Rich Menu 渲染                                 | 不同步正式選單。                                                   |
| `regression`              | 彙總必要 Job 的結果                            | 僅全部成功時通過，不重跑案例。                                     |

新增檢查先確認現有命令是否已提供相同證據。需要不同權限、獨立重試或隔離資源時才拆 Job。變更分工時同步核對觸發條件、失敗傳遞、分片覆蓋與最終關卡，避免漏跑或重跑。

## 操作規格

- 依根層規則直接提交至既有授權分支。建立分支或 PR（含 Draft）須明確授權。遇保護或推送衝突即停並回報，禁止繞過保護或強推。

- 先確認儲存庫、目標分支、基準及適用的 PR head SHA，本機用 `git rev-parse HEAD`、`git status --short` 和 `git diff` 核對提交與未提交差異。
- 查 CI 時核對檢查對應的 SHA 與工作流程執行記錄。失敗時讀取首個出錯的 job 和 step。若找不到執行記錄，從工作流程的事件、分支與路徑條件判斷是否應觸發。
- 調整工作流程時，以執行環境的 workflow YAML 核對事件、job 條件及權限。現有工作流程的用途及正式發布邊界見 [GitHub 專案設定](../../../.github/README.md#公開入口)。驗收記錄需包含 SHA、執行連結及相關 job 狀態。

[MCP 設定](../../../.codex/config.toml) · [Rich Menu 工作流程](../../../.github/workflows/rich-menu.yml) · [GitHub MCP Server](https://github.com/github/github-mcp-server) · [GitHub Actions 工作流程語法](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)
