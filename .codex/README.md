# Codex 專案設定

[現行架構 · 整體依賴圖](../docs/development/architecture.md#整體依賴圖)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[config.toml 配置共用功能、MCP server 與工具範圍] --> B[連線與授權實測]
    C[執行環境注入個人憑證] --> B
    B --> D[判定目標環境服務可用性]
    E[修改設定] --> F[核對官方參考與 schema]
```

[config.toml](config.toml) · [官方參考與 schema](../docs/development/tooling/openai-docs.md)

| 需求                               | 入口                                                                                                                                                            |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 全庫不變量與局部約束               | 根到工作目錄的 `../AGENTS.md` 鏈                                                                                                                                |
| 可重用、按任務載入的做法           | [Skills](../docs/development/workflow/codex.md#外部文件技能與來源封裝)，TanStack 套件知識由 [Intent CLI](../docs/development/stack/tanstack.md#intent) 按需載入 |
| 命令在沙箱外執行的允許、提示或禁止 | Codex 原生 [Rules](https://developers.openai.com/codex/rules/)                                                                                                  |
| 查外部工具或資料                   | [按需啟用 MCP](../docs/development/workflow/codex.md#mcp-按需啟用) 並確認授權                                                                                   |
| 保存業務規格、入口、操作與證據     | 來源 CONTEXT.md、README 與主題指南                                                                                                                              |

專案端沒有常駐的 Intent hook。型別、架構、契約與行為驗收由 package scripts 及測試執行。
