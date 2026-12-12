# Codex 專案設定

[config.toml](config.toml) 配置共用的 Codex 功能、MCP server 與工具範圍。個人憑證由執行環境注入，修改設定時查[官方參考與 schema](../docs/development/openai-docs.md)。服務是否可用以目標環境實際連線與授權為準。

| 需求                               | 入口                                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 全庫不變量與局部約束               | 根到工作目錄的 `../AGENTS.md` 鏈                                                                                           |
| 可重用、按任務載入的做法           | [Skills](../docs/development/skills.md)，TanStack 套件知識由 [Intent CLI](../docs/development/tanstack.md#intent) 按需載入 |
| 命令在沙箱外執行的允許、提示或禁止 | Codex 原生 [Rules](https://developers.openai.com/codex/rules/)                                                             |
| 查外部工具或資料                   | 配置並授權對應 MCP；依[任務索引](../docs/development/README.md#任務路由矩陣)選擇                                           |
| 保存業務規格、入口、操作與證據     | 來源 CONTEXT.md、README 與主題指南                                                                                         |

專案端沒有常駐的 Intent hook。型別、架構、契約與行為驗收由 package scripts 及測試執行。
