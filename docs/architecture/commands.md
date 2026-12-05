# 開發指令表

從儲存庫根目錄執行各指令。表中一列描述一項可獨立呼叫的動作，並標明輸入、結果和會寫入的範圍。角括號表示必填值，方括號表示選填值。

## 專案入口

[scripts 定義](../../package.json)是指令名稱與實作的來源。需要指定輸入的入口保留參數，便於本機、CI 與 Agent 共用。

| 指令 | 輸入 | 結果與副作用 |
| --- | --- | --- |
| `pnpm dev` | Bash、Java 21+、npm 與專案依賴 | 啟動 Auth、Firestore、Storage Emulator 與 Vite，載入本機測試身分。 |
| `pnpm dev:line` | `.env` 與 Vite 設定 | 啟動讀取環境設定的 Vite 開發服務 |
| `pnpm build` | 來源碼與建置環境 | 產生應用程式、更新路由樹；Vercel 建置透過 Vite 使用 Nitro |
| `pnpm preview` | 既有建置產物 | 啟動本機預覽服務 |
| `pnpm lint` | 原始碼與設定 | 回報 Oxlint 診斷 |
| `pnpm format <路徑...>` | 明確指定的檔案 | 由 Prettier 改寫檔案，須遵守目錄規則 |
| `pnpm format:check [路徑...]` | 指定檔案或預設工作樹來源 | 回報格式差異；省略路徑時略過生成檔與官方 shadcn/ui 檔案 |
| `pnpm format:check --base <Git SHA>` | Git 基準與 HEAD | 套用同一組原始碼及生成檔篩選，檢查已提交的變更 |
| `pnpm check:docs` | README、AGENTS 與 docs | 驗證本機連結 |
| `pnpm check:contracts` | 功能契約與接線、用例和測試 | 驗證實作狀態與契約一致 |
| `pnpm check:architecture` | 來源模組 | 驗證所有權與依賴邊界 |
| `pnpm check:bundle` | Build 產物 | 量測 SPA shell 的 gzip 體積並檢查預算 |
| `pnpm typecheck` | TypeScript 設定與路由樹 | 回報型別診斷 |
| `pnpm lsp` | 編輯器或程式的 stdio 輸入 | 啟動 TypeScript 7 原生語言伺服器 |
| `pnpm test:node` | `src/` 與 `tests/` 的 Node 測試 | 執行全量驗證所用的同一組 Node 測試 |
| `pnpm test:rich-menu:publish` | 本機發布測試與替身 | 驗證上傳、切換與重送，無須 LINE 憑證 |
| `pnpm test:rich-menu:render` | 版本化選單與 Chromium | 渲染 PNG 和 JSON 至 `dist/rich-menu/` |
| `pnpm test:browser` | 產品與測試專案、Chromium | 啟動測試服務，執行 Playwright，產生測試報告 |
| `pnpm feature:new --plan <契約>` | 功能決策與既有原始碼 | 唯讀核對建立、重用、Port 綁定與衝突 |
| `pnpm feature:new <契約>` | 功能契約 | 依契約建立功能檔案 |
| `pnpm feature:sync <Context.操作>` | 已存在的功能契約 | 同步生成器擁有的接線與摘要 |
| `pnpm component:new --list`／`--describe <kind>`／`--matrix` | 構件目錄 | 列出可選構件、顯示型別契約或輸出 Markdown 驗收矩陣 |
| `pnpm component:new <context或integration> <owner> <kind> <name> [<kind> <name> ...]` | 既有所有者與一組具名構件 | 驗證整批產出與依賴方向，一次建立可編輯檔案，保留既有內容 |
| `pnpm component:new --public <owner> <kind> <name>` | 來源 Context、可公開 Port 或 DTO | 在 contracts 定義並匯出供下游使用的型別 |
| `pnpm component:new context <owner> <adapter-kind> <name> --implements <port-kind> <port-name>` | Adapter 與輸出埠 | 依目錄支援的配對生成具名實作，使用編譯器預檢已存在或新建的 Port |
| `pnpm context:new <Context>` | Context 名稱 | 生成 Context 骨架 |
| `pnpm context:check` | 目前工作樹與已發布索引 | 檢查來源與產物摘要 |
| `pnpm context:query <查詢> [--scope 路徑]` | 查詢、已發布索引與可選來源範圍 | 精確查能力、所有者、操作、路由與資源。全庫自由查詢交給 Graphify |
| `pnpm context:trace <起點> <終點> [--types]` | 路徑、Route ID、集合或 SDK 能力 | 追蹤 AST 匯入，回傳有來源位置的最短路徑 |
| `pnpm context:inspect <路徑> [起始行] [結束行]` | 檔案與可選行號 | 回傳同範圍的 Repomix 片段、AST 證據與 LSP 符號，以及模組圖譜關係 |
| `pnpm context:definition <路徑> <行號> <欄號> [操作]` | 儲存庫路徑、從 1 起算的行與 UTF-16 欄 | 原生 LSP 查定義、型別、引用、實作與重新命名預覽 |
| `pnpm graphify <子命令>` | Graphify 參數 | 由固定版本 CLI 依選定子命令讀取或產生圖譜，首次可能下載工具 |
| `pnpm repomix <來源與選項>` | 路徑與封裝選項 | 由固定版本 CLI 封裝來源並輸出檔案，首次可能下載工具 |
| `pnpm verify:tanstack-catalog` | 已安裝版本及官方目錄 | 核對 TanStack 套件，會查詢官方目錄 |
| `pnpm line:simulator` | 模擬器設定 | 啟動本機 LINE API 模擬器 |
| `pnpm line:worker:mock` | 模擬器與本機佇列 | 以 mock 模式執行 LINE worker |
| `pnpm line:worker` | 佇列及正式 LINE 設定 | 執行 LINE worker，可能投遞真實訊息 |
| `pnpm line:menu preview` | 功能目錄 | 輸出生成的 LINE 選單 JSON |
| `pnpm line:menu create <png>` | 功能目錄、PNG、LINE 憑證 | 建立遠端選單後上傳圖片 |
| `pnpm line:menu create-grid <png> <json>` | 匯出產物及 LINE 憑證 | 驗證六格選單，建立遠端選單後上傳圖片 |
| `pnpm line:menu upload <選單 ID> <png>` | 既有選單、PNG、LINE 憑證 | 上傳遠端選單圖片 |
| `pnpm line:menu activate <選單 ID>` | 既有選單及 LINE 憑證 | 更新 LINE channel 的預設選單 |
| `pnpm line:menu:publish` | 已驗證的 PNG、JSON 與正式 LINE 憑證 | 按指紋發布遠端選單，上傳成功後才切換預設 |
| `pnpm firebase:setup` | Bash、Java 21+、npm | 取得本機 Firebase CLI 與模擬器，在 demo 專案確認服務可以啟動。 |
| `pnpm firebase:seed` | 運行中的本機模擬器 | 註冊測試身分並更新使用者顯示名稱。 |
| `pnpm test:firebase` | Java 21+、專案依賴、Chromium 與可用的模擬器連接埠 | 在一次性模擬器執行瀏覽器與規則測試。 |
| `pnpm firebase:connect` | Bash、npm、Google 帳號 | 登入並選取本庫預設 Firebase 專案，列出遠端 App 以驗證存取。 |
| `pnpm firebase:login [start\|finish]` | Bash、npm、Google 帳號 | 安裝缺少的 Firebase CLI、產生授權網址、隱藏輸入授權碼並核對帳號。start 與 finish 可在同一使用者環境分次執行。 |

## 已安裝 CLI

這張表涵蓋直接依賴所宣告的全部 CLI。版本取自目前安裝的套件。子命令列出本庫的使用情境，每個 CLI 的完整參數由 `pnpm exec <CLI> --help` 提供。

| 套件版本 | 原子指令 | 結果與副作用 |
| --- | --- | --- |
| `@ast-grep/cli` 0.51.3 | `pnpm exec ast-grep run --lang ts --pattern '<模式>' <路徑>` | 搜尋 AST 結構；`sg` 是同一 CLI 的別名 |
| `@ast-grep/cli` 0.51.3 | `pnpm exec ast-grep scan --rule <規則檔> <路徑>` | 用指定規則掃描來源；應用修正需另選寫入旗標 |
| `@tanstack/intent` 0.5.6 | `pnpm exec intent list` | 從本地安裝的套件列出技能 |
| `@tanstack/intent` 0.5.6 | `pnpm exec intent load <套件>#<技能>` | 讀出指定技能的內容 |
| `@tanstack/cli` 0.72.16 | `pnpm exec tanstack doc <產品> <路徑>` | 下載指定官方文件 |
| `@tanstack/cli` 0.72.16 | `pnpm exec tanstack create <專案名> [選項]` | 建立新專案，可下載模板與依賴 |
| `shadcn` 4.23.1 | `pnpm exec shadcn info --json` | 讀取本機元件設定 |
| `shadcn` 4.23.1 | `pnpm exec shadcn add <元件> --dry-run` | 透過 registry 預覽變更 |
| `shadcn` 4.23.1 | `pnpm exec shadcn add <元件>` | 安裝 registry 元件，可能新增檔案與依賴 |
| `cn` 0.5.2 | `pnpm exec cn build --content <來源> --out <路徑>` | 產生 class 合併表。本庫的 UI 已使用其 runtime，現行建置無須生成此表 |
| `nitro` 3.0.261103-rc | `pnpm exec nitro build --dir <獨立 Nitro 專案>` | 建置獨立 Nitro 專案；本庫從 `pnpm build` 接入 Nitro |
| `@tanstack/router-cli` 1.168.1 | `pnpm exec tsr generate` | 產生路由樹；同一工作樹的 Vite 生成程序也會寫這份檔案 |
| `@playwright/test` 1.65.2 | `pnpm exec playwright install chromium` | 下載本機瀏覽器 |
| `@playwright/test` 1.65.2 | `pnpm exec playwright test --config tests/rich-menu-render/playwright.config.ts` | 透過瀏覽器匯出 Rich Menu PNG 與 JSON |
| `@tanstack/oracles` 0.0.1 | `pnpm exec oracle-gaps --help` | 查閱可用參數。實際分析需要 Vitest 設定，目前專案測試用 Node runner |
| `typescript` 7.0.2 | `pnpm exec tsc --noEmit` | 型別檢查，由 `pnpm typecheck` 提供同一入口 |
| `typescript` 7.0.2 | `pnpm exec tsc --lsp --stdio` | 原生 LSP，由 `pnpm lsp` 提供同一入口 |
| `oxlint` 1.96.0 | `pnpm exec oxlint <路徑...>` | 檢查指定路徑；固定全專案範圍由 `pnpm lint` 維護 |
| `prettier` 3.10.2 | `pnpm exec prettier --check <路徑...>` | 回報指定檔案的格式差異 |
| `vite` 8.4.1 | `pnpm exec vite build` | 執行 Vite 建置，專案入口是 `pnpm build` |

Knip 和 dependency-cruiser 目前沒有直接依賴或專案入口。

## 現行組合流程

| 入口 | 呼叫順序 |
| --- | --- |
| `pnpm verify`、`pnpm verify:incremental` | 同一增量流程。文件、契約與架構檢查先行，依工作樹差異選擇相關測試或升級全量 |
| `pnpm verify:full` | 文件、契約與架構檢查併行 → Node 測試 → Build → TypeScript 與 bundle 體積檢查 → Playwright |
| `pnpm test:rich-menu` | `test:rich-menu:publish` 與 `test:rich-menu:render` 併行 |
| `pnpm context:refresh` | 複製來源快照 → Repomix 與 Graphify 在各自目錄併行 → AST 與 LSP 索引 → 發布共用產物 |
| Rich Menu CI 發布 | `pnpm test:rich-menu` → 保存 `dist/rich-menu/` → `pnpm line:menu:publish`，成功上傳後更新遠端預設選單 |

單檔測試使用 `node --test <測試檔>`。CI 的格式 job 呼叫 `pnpm format:check --base <Git SHA>`，與本機預設入口共用檔案篩選。CI 環境使用 `pnpm install --frozen-lockfile` 安裝鎖定套件，再以 `pnpm exec playwright install --with-deps chromium` 準備瀏覽器及系統依賴。

新增組合流程前，先用表中的輸入、產出與寫入範圍判斷順序。像 Build 會更新路由樹，型別檢查需要該產物。全量驗收先完成 Node 的腳手架建置案例，再生成應用程式產物。

Vite 開發伺服器、`tsr generate` 和正式 Build 可能寫入同一份路由樹，應在同一工作樹依序執行。Rich Menu 渲染寫入 `dist/rich-menu/`，應與可能清理 `dist/` 的建置錯開。全量瀏覽器測試沿用自己的服務與報告位置，正式 Build 和型別檢查完成後才啟動。重建索引期間避免修改來源，索引合併完成後再執行 `context:check`。

全量驗證使用一次性的 Auth、Firestore 與 Storage Emulator，與 `pnpm dev` 的持久化資料分離。規則和索引沿用部署設定。

## 提交與推送

- **MUST** 在現有 `work` 工作樹維護單一無父提交。推送前核對上游 SHA、本次範圍並完成全量驗證。
- **MUST** 推送 `work` 時以已查證的遠端 SHA 作為 `--force-with-lease` 基準。推送後比對本地與遠端 SHA，並確認提交數為 1。
