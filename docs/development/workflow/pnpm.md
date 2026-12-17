# pnpm 與 Node.js

## 版本與安裝

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["pnpm --version、node --version 對照 packageManager、engines.node"] --> B["從 pnpm-lock.yaml 根 importer . 核對實裝套件與 CLI"]
    B -->|多份版本| C["從實際匯入端確認；必要時 pnpm why 套件"]
    B -->|已核對| D["pnpm install --frozen-lockfile"]
    C --> D
    D --> E["專案流程 pnpm run；已安裝工具 pnpm exec"]
    E -->|工具缺失或版號不符| F["先查安裝與原始錯誤"]
```

CI 與部署各按其供應方式取得指定版本。Repo 外工具用各自固定版本。套件宣告可為範圍；依賴變更一併核對宣告、鎖檔及呼叫端。`pnpm-workspace.yaml` 採 isolated linker、project virtual store、`verifyDepsBeforeRun: error`、`allowBuilds` 與 `overrides`。

[套件版本與指令](../../../package.json) · [鎖檔](../../../pnpm-lock.yaml) · [工作區設定](../../../pnpm-workspace.yaml) · [pnpm 設定](https://pnpm.io/settings) · [pnpm exec](https://pnpm.io/cli/exec)

新增或修改 `allowBuilds` 或 `overrides` 項目時，在設定旁記錄決策理由。若有對應議題或可移除的版本條件，一併註明，供依賴升級時核對。

## 新工作階段的環境準備

- **MUST** Connect to Upstash Box `tanstack-work-v4-browser-medium` (ID `patient-chow-02803`) for development. Use another authorized environment only when evidence for the same task shows it is faster and more efficient. Report the comparison, including setup time and resource use.
- **MUST** Confirm runtime and pinned tools before execution or pre-commit verification. If inadequate, use an authorized isolated environment without lowering versions or skipping verification.

每個新 Shell 先執行 `source /workspace/home/activate`，再進入 `/workspace/home/app-line-mini`。核對遠端、工作樹、分支與 SHA，保留未提交的變更。乾淨且可快轉的 `work` 使用 `git pull --ff-only origin work` 同步。工具版本與依賴以專案宣告及鎖檔為準。唯讀查閱及純文件編輯無須重裝依賴。

比較替代環境時，以同一提交、輸入和驗收範圍記錄準備與執行耗時、快取狀態，並列出 CPU 時間、傳輸量或遠端呼叫次數等成本。不得以省略驗收、降版或使用正式資料換取速度。

在具備 Bash、Node 與 npm 的隔離 checkout 根目錄執行 [環境初始化](../../../scripts/dev/setup.sh)。它依 package.json 核對版本，必要時安裝至該工作樹的 `.data/dev`，以鎖檔安裝依賴，並只準備選定的額外工具：

```bash
bash scripts/dev/setup.sh -- pnpm typecheck
bash scripts/dev/setup.sh --firebase -- pnpm check:env:firebase
bash scripts/dev/setup.sh --browser -- pnpm check:env:playwright
```

可同時使用 `--firebase --browser`；以 `-- bash` 進入繼承工具路徑的 Shell，直接執行下方既有具名命令，不重複包裝每項檢查。已符合版本時也可用 `pnpm dev:setup`。不傳命令只準備環境，不啟動服務；後續 Shell 仍須使用同一入口取得工具路徑。缺少 Node/npm 時先由環境提供者安裝，無可執行環境則記錄阻礙，不宣稱未執行的驗收通過。

`--firebase` 沿用 Java 21，Linux 缺少時使用 Adoptium 官方套件及 SHA-256；其他平台使用官方安裝方式。`--browser` 沿用指定或既有 Chromium，缺少時使用 Playwright 原生安裝命令（可能需要系統套件安裝權限）。這些能力只有明確選取才準備。環境快取位於隔離工作樹，不跨並行工作樹共用，不保存 Emulator 業務狀態。初始化不決定選測、不執行全量回歸。

## 驗收入口

Codex 依任務、Git 差異（含未追蹤、刪除及重新命名）、來源 Context、公開契約、反向及傳遞依賴選擇最小充分驗收。先確定要證明的主張及影響範圍，再選擇下列獨立入口；不建立全量本機入口或自製選測引擎。

### 獨立驗收能力

| 指令                            | 職責及前置條件                                                          |
| ------------------------------- | ----------------------------------------------------------------------- |
| `pnpm lint`                     | 靜態程式規則；局部可用 oxlint 指定檔案                                  |
| `pnpm format:write`             | 自動修復 Git 差異格式（提交前）                                         |
| `pnpm format:check`             | 唯讀驗證 Git 差異格式                                                   |
| `pnpm check:api-docs`           | 核對 HTTP 路由清冊                                                      |
| `pnpm check:architecture`       | 架構及契約；含 dependency-cruiser、AST 與 check:contracts               |
| `pnpm check:dependencies`       | dependency-cruiser 宣告式模組依賴規則                                   |
| `pnpm analyze:knip`             | 未使用檔案、匯出、型別及依賴候選                                        |
| `pnpm analyze:duplication`      | src/app 重複片段候選與 JSON 報告                                        |
| `pnpm test`                     | 純 Node 套件；局部可用 node --test 指定檔案                             |
| `pnpm build`                    | 正式產物與路由生成                                                      |
| `pnpm typecheck`                | 型別；如需建置，使用建置後路由                                          |
| `pnpm check:bundle`             | 本輪 Build 產物隔離                                                     |
| `pnpm check:build-smoke`        | 本輪 Build 冒煙                                                         |
| `pnpm test:integration`         | 隔離 Node 套件                                                          |
| `pnpm test:api`                 | 正式 HTTP／RPC Spec（需要原生 RPC 接線時使用瀏覽器）                    |
| `pnpm test:browser`             | UI、導覽、響應式及裝置行為                                              |
| `pnpm test:e2e`                 | 完整跨系統使用者旅程                                                    |
| `pnpm test:playwright`          | 三類主 Playwright 套件，預設序列；不含專項                              |
| `pnpm test:playwright:shared`   | 未證明隔離的主套件案例，單 Worker                                       |
| `pnpm test:playwright:isolated` | 已證明隔離的主套件案例，兩個 Workers                                    |
| `pnpm test:serve`               | 在既有隔離 Emulator 中建立種子、啟動 LINE Simulator 與 Vite；不執行測試 |
| `pnpm verify:firebase`          | Firebase 專項                                                           |
| `pnpm test:rich-menu-render`    | Rich Menu 渲染；發布模擬另用 test:rich-menu-publish                     |

`pnpm verify:rich-menu` 僅供該專項發布門檻，非全庫入口。Node 整合案例精準選測使用 `pnpm firebase:exec "node --test --test-global-setup=./tests/support/node-suite.ts -- path/to/test.ts"`；瀏覽器使用 `pnpm firebase:exec "pnpm exec playwright test tests/browser/example.spec.ts"`（替換為實際路徑）。

### 按變更選擇

| 影響範圍               | 最小充分證據                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 純文件                 | 差異、連結、命令、規則一致性；AGENTS 變更另核對指令鏈及適用架構檢查                                               |
| 僅程式碼註釋           | 核對註釋語意、完整性及適用格式；涉及 JSDoc 型別或生成契約時加對應型別／契約檢查                                   |
| 一般程式修改           | 適用 typecheck／lint／格式與受影響測試；匯入、所有權或契約變更加 check:architecture                               |
| HTTP／RPC 契約         | check:architecture（已含 check:contracts）、適用 check:api-docs、正式入口案例                                     |
| Firebase／跨域交易     | 隔離 Emulator 內的受影響案例，驗證授權、回滾及適用重送；同次測試已涵蓋環境啟動則不重跑獨立檢查                    |
| GitHub Actions         | 校驗 YAML、觸發路徑、權限與對應具名命令。發布入口依 [GitHub 專案設定](../../../.github/README.md#公開入口) 核對。 |
| UI／路由／Bundle       | 受影響 UI 行為；新增路由或客戶端依賴等需建置時，先 build，再適用 bundle／preview                                  |
| 重大跨層改動、影響不明 | 擴大至受影響依賴閉包；無法可靠限定時依完整回歸清單驗收                                                            |

保留命令、結果、阻礙及未覆蓋範圍，不逐項重複報告無關工具。不降低安全、業務不變量或既有完整驗收覆蓋。

### 環境與精準選測

環境檢查可獨立執行。依待確認的能力選用；同一環境、同次驗收的整合測試若已涵蓋該能力且通過，即可沿用結果。

- `pnpm check:env:firebase` 啟動 Emulator，確認 Hub 列出 Auth、Firestore 與 Storage，並在結束時關閉服務。遇到連接埠占用時先辨認使用中的程序。
- `pnpm check:env:playwright` 啟動 Chromium，讀回本機測試頁標題後關閉瀏覽器。
- 純 Node 測試可直接執行 `node --test -- path/to/test.ts`。若所選測試或其傳遞匯入依賴未提交的 i18n 產物，先在同一工作樹執行 `pnpm i18n:compile`；正式命令已負責生成時不另重跑。需要 Firebase 時，由 [Emulator](../integrations/firebase.md#本機與驗收) 包住同一命令。
- `pnpm test` 使用[純測試清冊](../../../scripts/verify/pure-tests.json)，不啟動 Emulator；`pnpm test:integration` 對其餘 Node 測試啟動新隔離 Emulator，未分類案例保守歸此組。兩組完整且互斥；用 `node scripts/verify/node.mjs pure --list` 或 `node scripts/verify/node.mjs integration --list` 核對。全套 Node 入口沿用相同檔案清冊與 Emulator 檢查，可用 `node scripts/verify/node.mjs all --list` 核對；執行命令為 `pnpm firebase:exec "pnpm test:node:all"`。單檔驗收以實際案例數與退出碼為準。[Node 測試初始化](../../../tests/support/node-suite.ts) · [Node 26 測試執行器](https://nodejs.org/dist/latest-v26.x/docs/api/test.html)
- 乾淨的 PR checkout 需包含共同祖先提交，使用 `VERIFY_FORMAT_BASE=<共同祖先 SHA> pnpm format:check` 核對 PR 差異。檔案選取與 Markdown 格式檢查見 [Oxfmt](../standards/oxfmt.md)。

## 分階段與並行驗收

安排同一工作樹的檢查時，先判斷它們會讀寫哪些資源。

<a id="diagram-02"></a>

```mermaid
flowchart TD
    Stable{"輸入與生成產物已固定？"}
    Stable -->|否| Wait["先完成必要寫入或生成"]
    Wait --> Stable
    Stable -->|是| Conflict{"輸入、輸出或環境會互相干擾？"}
    Conflict -->|是| Serial["依序執行或隔離環境"]
    Conflict -->|否| Parallel["可並行執行"]
    Serial --> Failed{"有檢查失敗？"}
    Parallel --> Failed
    Failed -->|是| Retry["修正後重跑失敗項與受影響下游"]
    Failed -->|否| Save["記錄結果及證據適用範圍"]
```

- **MAY** Reuse valid evidence under the conditions below.
- **SHOULD NOT** Run full regression routinely without independent proof obligations or material risk.
- **MUST** Run full regression when CI or explicit instructions require it.

- **並行條件**：`pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm test:node:all`、`pnpm check:architecture` 均先執行 `i18n:compile`，Vite 也會生成同一個 `src/app/i18n/generated`；同一工作樹內須依序執行這些命令，並避免其他檢查同時讀取正在生成的產物。格式寫入、共用 Emulator 埠、種子帳戶或輸出目錄亦須隔離或依序執行。Bundle 與 preview 冒煙測試須使用本輪建置產物。[Bundle 檢查](../stack/vite.md#建置與驗收)
- **失敗後恢復**：記錄失敗階段、範圍、工作樹與退出碼。區分環境啟動、靜態檢查及業務斷言。輸入、工作樹、執行環境、設定及產物相同且證據仍有效時可沿用已通過的結果。影響無法可靠限定時擴大驗收。
- **完整回歸**：由 [CI 工作流程](../../../.github/workflows/verification.yml) 在推送至 `work`、以 `work` 為目標的非 Draft PR 開啟、重開、更新、轉為 Ready for review 或手動觸發時執行。Draft PR 事件不啟動實質驗收 Job。各 Job 的責任見 [CI 分工](github.md#ci-責任邊界)。純 Node 已涵蓋 Rich Menu 模擬發布，無須再跑該案例。各 Emulator 套件維持隔離；不因任務收尾自動執行此清單。

## PR 生命週期與回歸門檻

直接提交是本專案的預設方式；建立分支或 PR 必須取得使用者明確授權。僅在既有或已明確授權的 PR 流程中，開發中維持 Draft；完成最小充分驗收後才轉 Ready for Review。需要繼續高頻迭代時先轉回 Draft。合併前核對目前候選 SHA 的 regression Gate 成功結果，不以舊 SHA 的回歸證據替代。直接提交不等於已通過 PR 回歸，亦不因此擴大部署權限。
