# Codex 專案設定

維護儲存庫共用 Codex 設定、MCP 與 hook；不固化個人憑證、機器路徑或未經核准權限。

繼承 [根層規則](../AGENTS.md) 與 [本目錄指引](AGENTS.md)。現行架構依 [architecture.md](../docs/development/architecture.md)，[V2](../docs/development/architecture-change-v2.md) 為目標，不因 README 自動生效。

## 目錄結構

```text
.codex/
├── AGENTS.md
├── README.md
├── config.toml
└── hooks.json
```

以上為第一層目錄與正式檔案索引，不要求預建其他分類。

## 職責矩陣

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| config.toml | 專案設定、features 與 MCP | 個人憑證、產品邏輯 |
| hooks.json | SessionStart、PreToolUse 等既有 hook | 代替 Cloud 必要驗收 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph OWN[".codex/"]
    C["config.toml"]
    H["hooks.json"]
  end
  subgraph DEP["來源與消費者"]
    CLI["Codex CLI / 支援環境"]
    M["已配置 MCP servers"]
    P["專案原生命令"]
    A["AGENTS.md / 官方指南"]
  end
  CLI -->|載入設定| C
  CLI -->|適用環境載入| H
  C -->|配置| M
  H -->|事件接線| P
  CLI -->|指令鏈| A
```

箭頭表示設定、載入及命令引用，不是程式 import。schema、作用域與 hook 支援依實際版本及環境驗證。

## 依賴白名單

| 來源 | 允許依賴 | 禁止或限制 |
| --- | --- | --- |
| config.toml | 支援的設定鍵、已核准 MCP、環境引用 | 禁止個人 token 與機器絕對路徑 |
| hooks.json | 支援的事件與既有專案命令 | 不得擴大權限或取代必要驗收 |
| MCP | 任務相關的最小權限工具 | 配置存在不代表已連線或授權 |

**MUST** 依根層及本目錄規則核對實際消費面；不得新增未授權依賴、權限或寫入。

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| features / MCP | config.toml |
| 生命週期 hook | hooks.json |
| 開發規則與指南 | 目標 AGENTS.md、docs/development/ |

## 程式安置決策樹

```mermaid
flowchart TD
  START["新增構件"] --> Q0
  Q0{"專案設定或 MCP？"} -->|是| A0["config.toml"]
  Q0 -->|否| Q1
  Q1{"生命週期 hook？"} -->|是| A1["hooks.json"]
  Q1 -->|否| Q2
  Q2{"開發規則？"} -->|是| A2["對應 AGENTS.md"]
  Q2 -->|否| END
  END["工具指南歸 docs，個人設定留個人環境"]
```

## 公開入口

使用 Codex 原生配置鍵、具名 MCP 與事件。[config.toml](config.toml) 為實際設定來源，[hooks.json](hooks.json) 為 hook 來源，不另維護重複完整參數表。

## 命名規範

使用官方鍵、hook 事件名與既有 MCP server 名稱；遵循 TOML／JSON 語法。

## 狀態與快取管理

記憶、對話、個人設定及工具快取不納入共用配置。compaction 等 features 的支援及生效須依實際版本；圖譜產物依 [Graphify 指南](../docs/development/graphify.md)。

## Mini App 帳戶與查詢

不持有應用身分或查詢狀態；Firebase、LINE、TanStack 任務使用相符官方工具與已授權開發環境，不以 MCP 代替產品授權。

## 錯誤處理

解析、連線及 hook 失敗保留原始診斷；不關閉安全邊界，也不將手動執行當作自動觸發證據。

## 開發範例

新增配置先讀 [OpenAI／Codex 指南](../docs/development/openai-docs.md)；使用技能先查 [Skills 指南](../docs/development/skills.md)。現有 hooks 使用 SessionStart 與 PreToolUse。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| TOML／JSON 與官方 schema | 鍵、作用域及目標版本一致 |
| MCP／hook 目標環境 | 實際工具能力與觸發結果 |
| AGENTS 指令鏈 | 適用規則及 UTF-8 位元組符合配置限制 |
| 配置差異 | 無個人憑證及未授權權限 |

## 驗收

依實際 Codex 版本、CLI 解析及執行環境驗收；Cloud 必要檢查須可透過專案命令獨立執行。
