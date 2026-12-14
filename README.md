# app-line-mini

以 TanStack Start 建立的 LINE MINI App 與 Messaging API 應用。業務能力依 DDD 與六邊形架構組織，透過功能契約接入頁面、Server Function、HTTP 或聊天。[架構圖面索引](docs/architecture/README.md)

## 目錄樹

```text
./
├── .codex/
├── .github/
├── docs/
├── mocks/
├── scripts/
├── src/
└── tests/
```

## 快速開始

準備 Git、Bash、Node.js 24、Java 21+ 與 `package.json` 宣告的 pnpm。Firebase CLI 隨專案依賴安裝。瀏覽器驗收需執行 `pnpm exec playwright install --with-deps chromium`。

```sh
git clone https://github.com/963sup/app-line-mini.git
cd app-line-mini
pnpm install --frozen-lockfile
```

真機開發與部署的環境變數名稱見[環境設定範本](.env.example)。

依 [LINE 本機開發步驟](docs/development/line.md#本機開發) 分別啟動所需服務，再開啟 Vite 顯示的 Local 網址，使用本機測試帳戶登入。本人帳戶的第一個可觀察用例是 `POST /api/account/read-account`。 [實作](src/contexts/account/application/queries/directory/read-account.ts)

## 專案結構與文件導覽

| 位置                                                       | 責任                                    |
| ---------------------------------------------------------- | --------------------------------------- |
| [src/](src/README.md)                                      | 八個原始碼架構層、依賴與安置導覽        |
| [docs/](docs)                                              | 架構、設計與開發指南；歷史由 Git 保存   |
| [tests/](tests)                                            | 架構、整合與行為驗收                    |
| [mocks/](mocks)                                            | 模擬平台                                |
| [scripts/](scripts)                                        | 開發、驗收、生成及維運指令編排          |
| [.github/](.github/README.md)、[.codex/](.codex/README.md) | Rich Menu 發布工作流程與 Codex 專案設定 |

### 原始碼開發入口

| 架構層         | 開發規範                               | 作用域指引                             |
| -------------- | -------------------------------------- | -------------------------------------- |
| app            | [README](src/app/README.md)            | [AGENTS](src/app/AGENTS.md)            |
| bootstrap      | [README](src/bootstrap/README.md)      | [AGENTS](src/bootstrap/AGENTS.md)      |
| contexts       | [README](src/contexts/README.md)       | [AGENTS](src/contexts/AGENTS.md)       |
| core           | [README](src/core/README.md)           | [AGENTS](src/core/AGENTS.md)           |
| environments   | [README](src/environments/README.md)   | [AGENTS](src/environments/AGENTS.md)   |
| infrastructure | [README](src/infrastructure/README.md) | [AGENTS](src/infrastructure/AGENTS.md) |
| routes         | [README](src/routes/README.md)         | [AGENTS](src/routes/AGENTS.md)         |
| shadcn         | [README](src/shadcn/README.md)         | [AGENTS](src/shadcn/AGENTS.md)         |

### 規範與閱讀順序

[根 AGENTS.md](AGENTS.md) 維護全庫強制規則；[src/AGENTS.md](src/AGENTS.md) 維護原始碼邊界；[src/README.md](src/README.md) 定位各層詳細規範。依任務閱讀有效指令鏈與相關 README 章節；業務變更依[領域文件索引](src/contexts/README.md#領域文件閱讀索引)定位現行所有者及適用的章程、詞彙、模型與 Port。使用 [任務路由矩陣](docs/development/README.md#任務路由矩陣) 選用指南、技能、MCP 與原生工具，不必每次載入所有文件。

[架構圖面索引](docs/architecture/README.md) · [系統架構總覽](docs/architecture/system-architecture-overview.svg) · [Context Map](docs/architecture/context-map.svg) · [現行架構](docs/development/architecture.md) · [開發指南](docs/development/README.md)。

## 開發入口

以 `pnpm scaffold:operation` 建立或擴充 HTTP／RPC 入口。傳輸選擇、既有操作清冊與遷移進度見 [Operation 開發指南](docs/development/operations.md)。

- 首頁、Dashboard、Explore、Notifications 與 Profile 的頁面組裝由各自的[目錄路由](src/app/routes/README.md)維護。TanStack 自動維護路由樹。
- 從 [Context 目錄](src/contexts/README.md#領域文件閱讀索引) 查閱 15 個 Context 的交付狀態、所有權、章程及通用語言。
- 新增領域能力時，從[領域模組的開發基線](docs/development/architecture.md#領域模組的開發基線)選用現行契約與接線，依[驗收指南](docs/development/pnpm.md#驗收入口)驗證受影響的正式入口。
- 測試 LINE 聊天、Webhook、Rich Menu 或測試頻道時，查閱[LINE 整合](docs/development/line.md#真機開發)。
- Firebase 登入、Session、跨域交易、開發資料及遠端專案操作見[Firebase 整合](src/infrastructure/integrations/firebase/README.md)。
- Codex 的 Google Cloud、Firebase 與 TanStack 技能、MCP 和 CLI 見[官方 Agent 工具鏈](docs/development/README.md#任務路由矩陣)。
- 查全庫邊界、Context、構件或符號時，使用 [Graphify 的圖譜查詢](docs/development/graphify.md#查詢規則)。
- 全庫命名、分層及現行檢查以 [架構基準](docs/development/architecture.md) 與適用的 AGENTS.md 為準。
- 依影響範圍選擇開發、整合與瀏覽器驗收入口。完整回歸由 CI 或明確要求按清單執行。[pnpm 開發指引](docs/development/pnpm.md#驗收入口)

個人通知的 Thread、授權分頁與資料遷移見[通知設計](docs/design/notification-threads.md)。
