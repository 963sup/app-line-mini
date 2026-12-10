# 本機開發工具

管理本機 LINE 開發服務及 Worker 啟動；不持有產品用例或正式發布政策。

繼承 [根層規則](../AGENTS.md) 與 [本目錄指引](AGENTS.md)。現行架構依 [architecture.md](../docs/development/architecture.md)，[V2](../docs/development/architecture-change-v2.md) 為目標，不因 README 自動生效。

## 目錄結構

```text
tools/
├── AGENTS.md
├── README.md
└── line/
```

以上為第一層目錄與正式檔案索引，不要求預建其他分類。

## 職責矩陣

| 構件 | 所有權 | 不負責 |
| --- | --- | --- |
| line/dev.ts | Vite／Worker 啟動、模式及子程序 | 業務事件處理、發布 |
| tools/ | 具名本機服務入口 | 通用腳本與 fixture |

## 靜態依賴

```mermaid
flowchart TD
  subgraph OWN["tools/"]
    D["line/dev.ts"]
  end
  subgraph DEP["來源與消費者"]
    P["package.json"]
    M["mocks/ · Emulator / simulator"]
    C["LINE 配置"]
    V["Vite CLI"]
    W["Bootstrap Worker entry"]
    SDK["Bot SDK · 開發 Bot 核對"]
  end
  P -->|啟動| D
  D --> M
  D --> C
  D -->|子程序| V
  D -->|子程序| W
  D -->|明確真機模式| SDK
```

箭頭包含工具依賴及子程序接線；此處既有 SDK 使用僅是開發工具責任，非產品匯入白名單。

## 依賴白名單

| 來源 | 允許依賴 | 禁止或限制 |
| --- | --- | --- |
| line/dev.ts | Node 子程序、現有 Emulator／模擬器、LINE 配置與具名 Worker | 不重寫業務規則 |
| --real | 專用且核准的開發環境 | 禁止正式資源或自動回退真實服務 |

**MUST** 依根層及本目錄規則核對實際消費面；不得新增未授權依賴、權限或寫入。

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| 啟動器 | line/dev.ts |
| 環境檢查 | 重用 mocks/firebase/require-emulators.ts |
| 服務入口 | Vite CLI、Bootstrap Worker entry |
| 驗收及維運 | scripts/ |

## 程式安置決策樹

```mermaid
flowchart TD
  START["新增構件"] --> Q0
  Q0{"本機服務或 Worker 啟動？"} -->|是| A0["tools/line/"]
  Q0 -->|否| Q1
  Q1{"驗收或發布 CLI？"} -->|是| A1["scripts/"]
  Q1 -->|否| Q2
  Q2{"模擬與種子？"} -->|是| A2["mocks/"]
  Q2 -->|否| END
  END["產品用例歸 src/"]
```

## 公開入口

[package.json](../package.json) 的 pnpm dev:vite、pnpm dev:worker 及既有 --real 參數；預設模式要求本機 Emulator 與 LINE 模擬器，真機開發須另確認專用資源及授權。

## 命名規範

依服務與啟動責任命名，沿用 dev.ts、具名 service 與模式，不重建同類啟動器。

## 狀態與快取管理

端口、環境、子程序及停止訊號屬工具狀態；隔離模擬與真機模式，不將工具環境當成業務授權。

## Mini App 帳戶與查詢

提供 Mini App 開發環境，不預設可信使用者；帳戶、Session 及查詢經正式入口驗證。

## 錯誤處理

前置條件或目標不符時停止並保留診斷；不自動切換正式服務；維持子程序失敗退出與停止訊號清理。

## 開發範例

[line/dev.ts](line/dev.ts) 分離預設模擬模式及明確 --real 模式，啟動 Vite 或既有 Worker；環境設定依 [LINE 指南](../docs/development/line.md)。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| 模式及參數驗證 | 不合法配置拒絕 |
| 預設模擬 | Emulator／模擬器就緒才啟動 |
| 另行授權的開發環境 | 專用資源與開發 Bot 一致 |
| 子程序生命週期 | 停止、清理與非零退出 |

## 驗收

依 [LINE 指南](../docs/development/line.md) 驗收受影響的啟動情境；文件變更不啟動服務或使用真實憑證。
