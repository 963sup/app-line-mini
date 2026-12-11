# pnpm 與 Node.js

## 版本與安裝

1. 根目錄 `package.json` 的 `packageManager` 指定 pnpm，`engines.node` 指定 Node.js 主版本。先執行 `pnpm --version` 與 `node --version`，核對兩者都符合宣告。CI 與部署入口使用各自的供應方式取得專案指定版本。
2. 套件宣告可能是範圍。先讀 `pnpm-lock.yaml` 的根 importer `.`，再核對已安裝套件或 CLI。遇到多份相同套件時，從實際匯入端確認解析結果，必要時用 `pnpm why <套件>`。
3. 用 `pnpm install --frozen-lockfile` 依鎖檔安裝。用 `pnpm run <指令>` 執行專案流程，用 `pnpm exec <工具>` 執行已安裝的工具。Repo 外部工具使用各自設定的固定版本。
4. `pnpm-workspace.yaml` 以 isolated linker、project virtual store 及 `verifyDepsBeforeRun: error` 管理依賴，並以 `allowBuilds` 和 `overrides` 維護安裝政策。工具找不到或執行版不符時，先核對安裝和原始錯誤，依賴變更時一併檢閱宣告、鎖檔和呼叫端。

[套件版本與指令](../../package.json) · [鎖檔](../../pnpm-lock.yaml) · [工作區設定](../../pnpm-workspace.yaml) · [pnpm 設定](https://pnpm.io/settings) · [pnpm exec](https://pnpm.io/cli/exec)

新增或修改 `allowBuilds` 或 `overrides` 項目時，在設定旁記錄決策理由。若有對應議題或可移除的版本條件，一併註明，供依賴升級時核對。

## 新工作階段的環境準備

此節適用於新的本機、Codex 或其他具備 GitHub 及 Shell 能力的代理工作階段。GitHub 資料 API 能讀取及建立 Git 物件，但不提供 Node、套件安裝或測試執行環境。會話記憶、臨時沙箱及已安裝工具不保證跨工作階段保留。先確認實際可用工具，再依任務範圍準備環境；純文件或唯讀分析不需要安裝全部依賴。

### 選擇與隔離

- 先核對 Repository、目標分支、基準 SHA、工作樹及 GitHub 與套件 Registry 的可達性；保留其他工作變更。
- 優先使用已符合版本的工作區。若當前容器缺少版本、網路或 Shell，且已有授權的隔離 Shell 提供者可用，改在該環境 checkout 與驗收。曾以臨時 Upstash Box 的 Node runtime 驗證下列方法；它是可替換的執行環境，不是產品依賴。臨時環境不使用 keep-alive 或正式資料及憑證。
- 若沒有任何可執行且已授權的環境，明確記錄缺少的能力與未執行的驗收，不宣稱成功、不擴權。不要為了代理的 Runtime 而變更專案 engines、鎖檔或既有驗收標準。

### Node 與 pnpm

在隔離工作樹根目錄先檢查 `node --version`、`pnpm --version`。版本不符且有 Node/npm 的新沙箱，可使用原生 npm 安裝到使用者目錄，不覆蓋系統 Runtime，並從 package.json 取得版本，不重複維護版本常數：

```bash
node_range=$(node -p 'require("./package.json").engines.node')
pnpm_spec=$(node -p 'require("./package.json").packageManager')
toolchain="$HOME/.local/share/app-line-mini/toolchain"
npm install --prefix "$toolchain" --no-audit --no-fund "node@$node_range" "$pnpm_spec"
export PATH="$toolchain/node_modules/.bin:$PATH"
node --version
pnpm --version
pnpm install --frozen-lockfile
```

核對輸出符合 package.json，安裝失敗先讀原始錯誤及 Registry 可達性。若一開始沒有 Node/npm，先由環境提供者安裝相符 Node 與 npm。使用已符合版本的工作區只需安裝鎖定依賴（如尚未安裝）。

### Emulator、瀏覽器與 Build

僅在需要對應驗收時準備額外工具。Firebase Emulator 使用 Java 21；Playwright 優先使用專案鎖定版本的原生安裝入口 `pnpm exec playwright install --with-deps chromium`，或依環境選用已支援的系統 Chromium。對於可連外且允許在臨時 Debian Linux 沙箱安裝系統套件的情況，以下是可重現的備用方法（支援 x86_64 與 aarch64；其他平台依其官方安裝方式）：

```bash
case "$(uname -m)" in
  x86_64) java_arch=x64 ;;
  aarch64|arm64) java_arch=aarch64 ;;
  *) echo "請使用本平台 Java 21 安裝方式" >&2; exit 1 ;;
esac
export JAVA_HOME="$HOME/.local/share/app-line-mini/java21"
mkdir -p "$JAVA_HOME"
java_archive=$(mktemp)
curl -fL --retry 2 "https://api.adoptium.net/v3/binary/latest/21/ga/linux/$java_arch/jre/hotspot/normal/eclipse" -o "$java_archive"
tar -xzf "$java_archive" --strip-components=1 -C "$JAVA_HOME"
rm -f "$java_archive"
export PATH="$JAVA_HOME/bin:$PATH"
java -version
# 僅在已授權的臨時 Debian 沙箱、需要瀏覽器且尚未安裝時：
sudo -n apt-get update
sudo -n apt-get install -y --no-install-recommends chromium
chromium --version
```

Java 或 Chromium 已可用時沿用，不重複安裝。使用其他作業系統時依 [Firebase](firebase.md) 與 [Playwright](playwright.md) 準備對應依賴。

若隔離環境的 `localhost` 優先解析到 IPv6，而 TanStack Start prerender 使用 IPv4 URL，Vite 建置可能在編譯成功後出現 `ECONNREFUSED 127.0.0.1:<port>`。先檢查 `node -e 'require("node:dns").lookup("localhost",{all:true},console.log)'`。在已重現此問題的 Linux 沙箱使用：

```bash
export NODE_OPTIONS="${NODE_OPTIONS:+$NODE_OPTIONS }--dns-result-order=ipv4first"
pnpm build
```

此設定保留正式 prerender，不停用建置步驟。曾以相同未修改基準重現失敗，調整解析順序後正式 Build、Bundle 與 Preview Smoke 通過。

工具路徑與 NODE_OPTIONS 是每個 Shell 的執行環境；新 Shell 若未繼承，重新 export 對應值，不假設安裝在其他容器或已過期的臨時沙箱仍可用。確認版本及適用環境後，依下方具名驗收入口執行最小充分檢查；不建立全量固定流程。

## 驗收入口

Codex 依任務、Git 差異（含未追蹤、刪除及重新命名）、來源 Context、公開契約、反向及傳遞依賴選擇最小充分驗收。先確定要證明的主張及影響範圍，再選擇下列獨立入口；不建立全量本機入口或自製選測引擎。

### 獨立驗收能力

| 指令 | 職責及前置條件 |
| --- | --- |
| `pnpm lint` | 靜態程式規則；局部可用 oxlint 指定檔案 |
| `pnpm format:write` | 自動修復 Git 差異格式（提交前） |
| `pnpm format:check` | 唯讀驗證 Git 差異格式 |
| `pnpm check:api-docs` | API 文件清冊 |
| `pnpm check:architecture` | 架構及契約；已涵蓋 check:contracts |
| `pnpm test` | 純 Node 套件；局部可用 node --test 指定檔案 |
| `pnpm build` | 正式產物與路由生成 |
| `pnpm typecheck` | 型別；如需建置，使用建置後路由 |
| `pnpm check:bundle` | 本輪 Build 產物隔離 |
| `pnpm check:build-smoke` | 本輪 Build 冒煙 |
| `pnpm test:integration` | 隔離 Node 套件 |
| `pnpm test:e2e` | 隔離主 Playwright 套件（browser、e2e 與正式 HTTP／RPC spec） |
| `pnpm verify:firebase` | Firebase 專項 |
| `pnpm test:rich-menu-render` | Rich Menu 渲染；發布模擬另用 test:rich-menu-publish |

`pnpm verify:rich-menu` 僅供該專項發布門檻，非全庫入口。Node 整合案例精準選測使用 `pnpm firebase:exec "node --test --test-global-setup=./tests/support/node-suite.ts -- path/to/test.ts"`；瀏覽器使用 `pnpm firebase:exec "pnpm exec playwright test tests/browser/example.spec.ts"`（替換為實際路徑）。

### 按變更選擇

| 影響範圍                                     | 最小充分證據                                                                                                   |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 純文件                                       | 差異、連結、命令、規則一致性；AGENTS 變更另核對指令鏈及適用架構檢查                                            |
| 僅程式碼註釋                                 | 核對註釋語意、完整性及適用格式；涉及 JSDoc 型別或生成契約時加對應型別／契約檢查                                |
| 一般程式修改                                 | 適用 typecheck／lint／格式與受影響測試；匯入、所有權或契約變更加 check:architecture                            |
| HTTP／RPC 契約                               | check:architecture（已含 check:contracts）、適用 check:api-docs、正式入口案例                                  |
| Firebase／跨域交易                           | 隔離 Emulator 內的受影響案例，驗證授權、回滾及適用重送；同次測試已涵蓋環境啟動則不重跑獨立檢查                 |
| GitHub Actions                               | 校驗 YAML、觸發路徑、權限與對應具名命令。發布入口依 [GitHub 專案設定](../../.github/README.md#公開入口) 核對。 |
| UI／路由／Bundle                             | 受影響 UI 行為；新增路由或客戶端依賴等需建置時，先 build，再適用 bundle／preview                               |
| 重大跨層改動、影響不明 | 擴大至受影響依賴閉包；無法可靠限定時依完整回歸清單驗收 |

保留命令、結果、阻礙及未覆蓋範圍，不逐項重複報告無關工具。不降低安全、業務不變量或既有完整驗收覆蓋。

### 環境與精準選測

環境檢查可獨立執行。依待確認的能力選用；同一環境、同次驗收的整合測試若已涵蓋該能力且通過，即可沿用結果。

- `pnpm check:env:firebase` 啟動 Emulator，確認 Hub 列出 Auth、Firestore 與 Storage，並在結束時關閉服務。遇到連接埠占用時先辨認使用中的程序。
- `pnpm check:env:playwright` 啟動 Chromium，讀回本機測試頁標題後關閉瀏覽器。
- 純 Node 測試可直接執行 `node --test -- path/to/test.ts`。需要 Firebase 時，由 [Emulator](firebase.md#本機與驗收) 包住同一命令。
- `pnpm test` 使用[純測試清冊](../../scripts/verify/pure-tests.json)，不啟動 Emulator；`pnpm test:integration` 對其餘 Node 測試啟動新隔離 Emulator，未分類案例保守歸此組。兩組完整且互斥；用 `node scripts/verify/node.mjs pure --list` 或 `node scripts/verify/node.mjs integration --list` 核對。全套 Node 入口沿用相同檔案清冊與 Emulator 檢查，可用 `node scripts/verify/node.mjs all --list` 核對；執行命令為 `pnpm firebase:exec "pnpm test:node:all"`。單檔驗收以實際案例數與退出碼為準。[Node 測試初始化](../../tests/support/node-suite.ts) · [Node 24 測試執行器](https://nodejs.org/dist/latest-v24.x/docs/api/test.html)
- 乾淨的 PR checkout 需包含共同祖先提交，使用 `VERIFY_FORMAT_BASE=<共同祖先 SHA> pnpm format:check` 核對 PR 差異。檔案選取與 Markdown 格式檢查見 [Prettier](prettierrc.md)。

## 分階段與並行驗收

- **並行條件**：工作樹固定後，型別、Lint、格式與純 Node 檢查可並行。共用 Emulator 埠、種子帳戶或輸出目錄時依序執行。Bundle 與 preview 冒煙測試須使用本輪建置產物。[Bundle 檢查](vite.md#建置與驗收)
- **失敗後恢復**：記錄失敗階段、範圍、工作樹與退出碼。區分環境啟動、靜態檢查及業務斷言，修正後重跑失敗項與受影響的下游。輸入、工作樹、設定及產物相同時可沿用已通過的結果。
- **完整回歸**：由 [CI 工作流程](../../.github/workflows/verification.yml) 對 Ready PR 執行，或依明確要求執行；Draft PR 不啟動實質驗收 Job。獨立執行 static、build、integration、firebase、e2e、rich-menu Job；保留 build → typecheck → bundle → preview 的產物依賴及各驗收 Job 的原有命令，regression Gate 僅在所有必要 Job 成功時通過。純 Node 已涵蓋 Rich Menu 模擬發布，無須再跑該案例。各 Emulator 套件維持隔離；不因任務收尾自動執行此清單。
