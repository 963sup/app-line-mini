# pnpm 與 Node.js

## 版本與安裝

1. 根目錄 `package.json` 的 `packageManager` 指定 pnpm，`engines.node` 指定 Node.js 主版本。先執行 `pnpm --version` 與 `node --version`，核對兩者都符合宣告。CI 與部署入口使用各自的供應方式取得專案指定版本。
2. 套件宣告可能是範圍。先讀 `pnpm-lock.yaml` 的根 importer `.`，再核對已安裝套件或 CLI。遇到多份相同套件時，從實際匯入端確認解析結果，必要時用 `pnpm why <套件>`。
3. 用 `pnpm install --frozen-lockfile` 依鎖檔安裝。用 `pnpm run <指令>` 執行專案流程，用 `pnpm exec <工具>` 執行已安裝的工具。Repo 外部工具使用各自設定的固定版本。
4. `pnpm-workspace.yaml` 以 isolated linker、project virtual store 及 `verifyDepsBeforeRun: error` 管理依賴，並以 `allowBuilds` 和 `overrides` 維護安裝政策。工具找不到或執行版不符時，先核對安裝和原始錯誤，依賴變更時一併檢閱宣告、鎖檔和呼叫端。

[套件版本與指令](../../package.json) · [鎖檔](../../pnpm-lock.yaml) · [工作區設定](../../pnpm-workspace.yaml) · [pnpm 設定](https://pnpm.io/settings) · [pnpm exec](https://pnpm.io/cli/exec)

新增或修改 `allowBuilds` 或 `overrides` 項目時，在設定旁記錄決策理由。若有對應議題或可移除的版本條件，一併註明，供依賴升級時核對。

## 驗收入口

日常優先使用 pnpm check（typecheck、lint、變更格式）、pnpm test（純 Node）、pnpm test:integration（隔離 Node 套件）、pnpm test:e2e（主瀏覽器套件）、pnpm build（建置）、pnpm verify（全量）。原子命令保留供精準選測；verify:full 為相容入口。

### 按變更選擇

| 影響範圍 | 最小充分證據 |
| --- | --- |
| 純文件 | 差異、連結、命令、規則一致性；AGENTS 變更另核對指令鏈及適用架構檢查 |
| 一般程式修改 | 適用 typecheck／lint／格式與受影響測試；匯入、所有權或契約變更加 check:architecture |
| HTTP／RPC 契約 | check:architecture（已含 check:contracts）、適用 check:api-docs、正式入口案例 |
| Firebase／跨域交易 | 隔離 Emulator 內的受影響案例，驗證授權、回滾及適用重送；同次測試已涵蓋環境啟動則不重跑獨立檢查 |
| UI／路由／Bundle | 受影響 UI 行為；新增路由或客戶端依賴等需建置時，先 build，再適用 bundle／preview |
| 重大跨層改動、完整發布驗收、明確全量要求 | pnpm verify |

同一輸入、工作樹、設定及產物的已通過檢查可沿用；修正後重跑受影響項及必要下游。保留命令、結果、阻礙及未覆蓋範圍，不逐項重複報告無關工具。不降低安全、業務不變量或既有完整驗收覆蓋。



環境檢查可獨立執行。依待確認的能力選用；同一環境、同次驗收的整合測試若已涵蓋該能力且通過，即可沿用結果。

- `pnpm check:env:firebase` 啟動 Emulator，確認 Hub 列出 Auth、Firestore 與 Storage，並在結束時關閉服務。遇到連接埠占用時先辨認使用中的程序。
- `pnpm check:env:playwright` 啟動 Chromium，讀回本機測試頁標題後關閉瀏覽器。

- 純 Node 測試可直接執行 `node --test -- path/to/test.ts`。需要 Firebase 時，由 [Emulator](firebase.md#本機與驗收) 包住同一命令。
- `pnpm test` 使用[純測試清冊](../../scripts/verify/pure-tests.json)，不啟動 Emulator；`pnpm test:integration` 對其餘 Node 測試啟動新隔離 Emulator，未分類案例保守歸此組。兩組完整且互斥；用 `node scripts/verify/node.mjs pure --list` 或 `node scripts/verify/node.mjs integration --list` 核對。原 `pnpm firebase:exec "pnpm test:node:all"` 保留供相容使用，不再是完整驗收的 Node 入口。單檔驗收以實際案例數與退出碼為準。[Node 測試初始化](../../tests/support/node-suite.ts) · [Node 24 測試執行器](https://nodejs.org/dist/latest-v24.x/docs/api/test.html)
- `pnpm format:check` 預設以 `HEAD` 為比較基準，檢查符合腳本篩選條件的變更檔與未追蹤檔。若在乾淨的 PR checkout 執行，使用 `VERIFY_FORMAT_BASE=<共同祖先 SHA> pnpm format:check` 檢查 PR 的變更，並確保 checkout 包含該提交。[格式檢查腳本](../../package.json)

## 分階段與並行驗收

1. **開發中按差異選測。** 先完成同批的衝突處理、實作與測試修正，再從受影響的正式入口選最小測試範圍。單純文件變更核對對應的連結、命令及文件檢查。
2. **獨立檢查並行。** 工作樹固定時，可同時跑適用的型別、Lint、格式和純 Node 測試。共用 Emulator 埠、種子帳戶或輸出目錄的工作依序執行，具備各自隔離的環境才並行。Bundle 檢查使用本輪建置的產物，使用 Vite preview 的瀏覽器測試也要等建置完成。[Bundle 檢查](vite.md#建置與驗收) · [Playwright 設定](../../playwright.config.ts)
3. **失敗後從對應階段恢復。** 記錄各檢查的範圍、工作樹狀態與退出碼。先區分環境啟動、靜態檢查和業務行為的失敗，修正後重跑失敗項和受修正影響的下游檢查。輸入、設定與產物皆相同時，可沿用已通過的結果。
4. **交付前以定案版本做全量驗收。** 明確要求全量驗收，或跨層變更須由完整流程驗收時，在同一份定案工作樹跑 `pnpm verify`。組合指令先跑靜態規則與純測試，再建置、型別及產物驗收，最後才啟動隔離整合與 E2E。各階段記錄實際耗時，遇第一個失敗即停止並保留退出碼。保留三次 Emulator 生命週期直到測試資料隔離證明可安全合併；不以推測性並行或快取冒充效能成果。[驗收指令](../../package.json)
