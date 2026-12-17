# app-line-mini

[現行架構 · 整體依賴圖](docs/development/architecture.md#整體依賴圖)

成員透過 LINE MINI App 或 LINE 聊天協作，平台逐次依來源資格授權。系統採 TanStack Start、Messaging API、DDD 與六邊形架構，頁面、Server Function、HTTP 與聊天透過功能契約接入。

![成員、企業營運平台、LINE 與 Firebase Auth](docs/design/diagrams/c4/C4Context.png)

[Mermaid 圖源 · C4Context](docs/design/diagrams/c4/C4Context.mmd)

[全庫 Mermaid 圖表清冊](docs/design/diagrams/catalog.md) · [圖解導覽](docs/design/README.md#圖解導覽)涵蓋現行流程、候選設計與驗收案例。

## 快速開始

準備 Git、Bash、Node.js 26、Java 21+ 與 `package.json` 宣告的 pnpm。Firebase CLI 隨專案依賴安裝。瀏覽器驗收需執行 `pnpm exec playwright install --with-deps chromium`。

```sh
git clone https://github.com/963sup/app-line-mini.git
cd app-line-mini
pnpm install --frozen-lockfile
```

真機開發與部署的環境變數名稱見[環境設定範本](.env.example)。

依 [LINE 本機開發步驟](docs/development/integrations/line/README.md#本機開發) 分別啟動所需服務，再開啟 Vite 顯示的 Local 網址，使用本機測試帳戶登入。本人帳戶的第一個可觀察用例是 `POST /api/account/read-account`。 [實作](src/contexts/account/application/queries/directory/read-account.ts)

## 專案結構與文件導覽

| 要做的事               | 從這裡開始                                              |
| ---------------------- | ------------------------------------------------------- |
| 找頁面、用例或技術實作 | [原始碼職責矩陣](src/README.md#職責矩陣)                |
| 確認業務規則與交付狀態 | [領域文件索引](src/contexts/README.md#領域文件閱讀索引) |
| 查架構、設計與維運     | [文件索引](docs/README.md)                              |
| 選擇開發工具與驗收方式 | [開發指南](docs/development/README.md)                  |

多語系訊息與設定放在 `messages/`、`project.inlang/`。測試、模擬平台與指令分別放在 `tests/`、`mocks/`、`scripts/`。CI 與 Codex 設定分別位於 `.github/`、`.codex/`。

### 規範與閱讀順序

先讀[全庫規則](AGENTS.md)，再查變更路徑的 `AGENTS.md` 與 README。

## 開發入口

新增或擴充 HTTP／RPC 入口前，先查[操作清冊](docs/development/operations.md#傳輸入口與意圖的雙向對照)是否已有相同意圖。需要新入口時使用 `pnpm scaffold:operation`。
