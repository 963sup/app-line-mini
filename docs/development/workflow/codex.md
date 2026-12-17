# Codex 開發指南

本指南描述代理使用既有儲存庫的工作方式，不增加業務政策、架構權限或固定驗收流程。遵守`../../../AGENTS.md`、目標作用域指引、[現行架構](../architecture.md)及適用驗收條件。

## 任務與證據

- **MUST** Enumerate repository-wide review scope; apply consistent criteria, fix confirmed same-class issues in the same pass when asked, and report coverage and blockers.

從需求、可觀察結果與限制出發。依 [三個基礎模型](../foundations/foundational-models.md)判斷業務語意、責任歸屬及技術選擇。從正式入口或已知符號開始，沿實際呼叫與資料所有權追到來源 Context，再定位必要改動。純文件或局部技術任務不需要套用全部業務語意。

- 先確認工作樹、基準提交、未提交變更與適用指引；保留其他任務的改動。
- 業務所有權查 [Domain Map](../../../src/contexts/domain-map.md) 與[領域索引](../../../src/contexts/README.md)。邊界複核任務依 [待驗證優先序](../../../src/contexts/domain-map.md#待驗證優先序) 選定具名協作與最小充分證據，再回查來源章程、模型、Port 和實際操作。待驗證事項不是已確認缺陷或已核定的遷移；候選能力不代表已交付，不因目錄存在移轉所有權。
- 依[專項指南](../README.md#專項指南)選擇工具。業務意圖先定位來源 Context、既有 Operation ID 及公開契約；已知名稱用 `rg` 或 `git grep`，需辨識同名符號、別名、重新匯出或引用時用 TypeScript Native LSP，語法模式用 ast-grep。未知跨域拓撲才用 Graphify，需要完整局部來源才用 Repomix。每次以當前工作樹核對定義、引用及實際呼叫端；圖譜與封裝須核對基準，不能代替現行程式、契約或 Runtime 證據。不維護平行符號清冊，也不強制使用全部工具。
- 技術問題優先查鎖定版本與原生能力。Skills 提供專項方法，MCP 提供具名外部能力；不可用時記錄影響並選擇可靠替代，不將工具不可用當作驗證成功。新工作階段需要執行命令時，依 [環境準備](pnpm.md#新工作階段的環境準備) 先確認可執行的隔離工作區及鎖定工具；不要將上一階段的工具可用性或沙箱存續當成前提。
- 小任務直接完成；複雜任務依需要拆成可獨立理解及驗證的切片。計畫不是額外架構層，也不要求每次建立文件。

### 按需讀取文件

依[任務路由矩陣](../README.md#任務路由矩陣)選入口。已知標題或 ID 可直接查，保留來源的適用範圍與交付狀態。圖表用於定位，拒絕、撤權、重送與並行條件回查來源契約和測試。

在專案根目錄按完整 ID 查操作清冊與 HTTP 路由表。純 RPC 只有清冊列。查無結果時再按路徑或符號追查，不能僅憑前綴推定所有者或判定未實作。

```sh
id=account.directory.read
git grep -nF -e "\`$id\`" -e "[$id](" -- docs/development/operations.md src/routes/api/README.md
```

下例適用於標題獨立成行的 Markdown。先取單節，不含子節。標題不存在或重名時命令回傳非零，改用 `grep -nE '^#{1,6} ' "$file"` 定位並核對父節。要包含二級標題下的子節，將 `/^#+ /` 改為 `/^##? /`。

```sh
file=src/contexts/domain-map.md
awk -v h='## Context Map（上下文關係）' '
  /^#+ / { show = ($0 == h); if (show) hits++ }
  show { section = section $0 ORS }
  END { if (hits != 1) exit 1; printf "%s", section }
' "$file"
```

跨文件核對時，[LINE 派送](../../../src/infrastructure/integrations/line/README.md#issueclosed-群組通知)對照[通知資格](../../../src/contexts/repository/CONTEXT.md#line-群組通知)，[文件來源](../../../src/contexts/repository/model.md#文件位置與-issue-來源)對照[標籤複製](../../../src/contexts/repository/CONTEXT.md#建立-issue-時的標籤複製)。

### 根因與漸進精簡

依根層 Simplicity 公理，從必要業務行為、不變量、契約、責任與實際消費者推導最小充分方案。以第一性原理、KISS、YAGNI、DRY、奧卡姆剃刀、80/20 與 Native First 判斷：優先評估消除非必要機制、修正根因、合併同語意實作、重用既有契約或鎖定原生能力，再考慮修改或新增實作；僅在具體需求或必要隔離邊界證明有價值時引入抽象。這是選擇原則，不是固定步驟。

正常開發與審查即為漸進收斂的機會：沿實際呼叫、資料與依賴找出重複權威、無必要間接層、平行路徑、過時相容層及推測性機制，判斷其責任、存在理由、靜態與執行期消費者及相容／保留義務。充分證據確認冗餘時，在授權範圍內直接消除或合併並清理已失效接線、引用及文件，而非只提出建議或再加一層補丁；證據不足則保留並說明，超出範圍的實質問題依根層規則回報。不為無關清理擴張任務，也不把無靜態引用當成無執行期用途。

以 Git diff、既有依賴分析、契約與定向測試比較變更前後，證明實際移除了何種重複責任、狀態、執行路徑、依賴或維護成本，並保留必要的業務語意、授權、交易、相容性及驗證能力。LOC、檔案數與層數只作輔助觀察，不設負增長配額、綜合分數或強制全庫掃描；必要的 Port、Adapter、測試與安全機制不因形式簡短而移除。簡單變更沿用既有差異與驗收證據即可。

### 產品任務的局部開發

依 Business → Architecture → Technology 推導實際需求及成功條件。從 [需求索引](../../../src/contexts/README.md#從需求找到修改點)定位來源 Context 與 Domain Module，再按資料流選讀統一語言、公開契約、Port、Adapter、Bootstrap 接線與定向測試。具名公開契約能承接既有語意時直接重用，涉及第二個所有者才沿協作契約展開。

從一個可驗收的業務結果選擇最接近的正式執行路徑。沿用 Core 契約、Infrastructure 技術機制與 Bootstrap 組裝，UI 及平台接點優先使用已採用的 TanStack、Firebase 原生能力與 shadcn Registry 元件。由來源 Context 決定授權、政策、狀態與事件，再沿實際消費者接到操作入口。由具體切片發現的技術缺口推動架構演進。共用構件須有已知消費者與一致語意。[八種正式執行路徑](../../../src/README.md#完整執行路徑)

從本機搜尋與來源測試開始。匯入方向或框架入口有疑問時用 AST，其餘工具依[任務與證據](#任務與證據)選用。

用實際功能變更觀察工作能否在來源域內完成、公開契約是否重用、哪些消費者需要跟著修改，以及為理解與驗證讀取了哪些路徑、執行了哪些檢查。從既有差異與測試結果取證。主張效率改善時，使用同類任務或相同驗證條件比較上下文範圍與耗時。以行為正確性、業務價值與維護成本決定是否調整架構，開啟範圍依[現行架構基準](../architecture.md#現行架構基準)。

### TanStack 任務路由

先跟到實際匯入者及鎖定版本。以 `intent list --json` 選擇最小技能，讀取相應套件技能及其必要前置；對不上該版 API 時回查安裝來源。[TanStack 指南](../stack/tanstack.md#intent)集中維護技能索引、Source MCP 與 CLI 入口。用 Graphify 定位跨邊界候選，Repomix 按資料流封裝，LSP 從具名呼叫點核對定義與引用。從 Router Loader、Query key 或 DB Collection 找到實際資料讀取方，先以瀏覽器請求計數或具名 Devtools 面板重現，再決定哪些路徑需要改動。

### TanStack Oracles

- **MUST** Use `$oracles-explore` on request or to find counterexamples across inputs, state transitions or replays.
- **SHOULD** Consider `$oracles-explore` for latent defects, inconsistent behavior or coverage gaps when a few examples cannot establish the expected behavior.

- **MUST** Follow this section for dependencies and isolation of checks, mutations and test data. Report actions and reproducible findings.

#### 語意路由

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Goal{"需要哪種證據？"}
    Goal -->|目前如何處理重送| Trace["沿正式入口追查呼叫與契約"]
    Goal -->|指定 Oracles 或找出重送生效兩次的條件| Probe["以可重現輸入探測實際入口"]
    Probe --> Rule{"契約能決定預期結果？"}
    Rule -->|否| Ask["列出衝突與反例，交由使用者裁決"]
    Rule -->|是| Model["依契約建立獨立模型"]
    Model --> Check["隔離驗證基準與變異"]
    Check -->|不符預期| Report["縮小反例並記錄重現方式"]
    Check -->|未發現反例| Limit["標明檢查範圍與缺口"]
```

有指定範圍時從該範圍開始。未指定時，先盤點全庫可獨立驗證的公開行為，依影響、組合複雜度、既有驗證缺口與驗證成本排序，列出優先候選及理由。分開記錄已盤點與實際驗證的範圍。

按[技能鎖檔與復原規則](#外部文件技能與來源封裝)載入 `$oracles-explore`，缺少時依鎖檔復原。探測前先從權威契約與既有測試推導候選不變量，保留可重現的輸入。

#### 隔離與驗證

工具與探索資料分開管理。`@tanstack/oracles`、`fast-check` 與 `vitest` 固定由專案 `devDependencies` 及 pnpm 鎖檔管理，使用 `pnpm install --frozen-lockfile` 復原，不需另外建立 Box 工具專案。技能鎖檔只固定指引；探索時優先核對已安裝套件內的對應版本技能。探索仍使用隔離目錄，保留待測純模組的相對路徑。

探索檔、合成資料和變異檢查只在隔離目錄執行。以來源契約建立獨立預期，確認故意錯誤的觀測值會被檢出。限定單一 Oracle 檔案，先驗證基準，再以 `pnpm exec oracle-gaps --package . --source <source> --seed 42 --contexts 1` 檢查漏網變異。記錄來源提交、工具版本、種子、最小反例與未覆蓋範圍。若採用 Vitest，限於具名神諭案例，避免重跑 Node 或 Playwright 已擁有的測試。

僅探索時，回報最小反例、契約依據與重現方式。任務包含修復時，將已確認違反契約的最小反例帶回原有測試，先重現再修正，依既有驗收入口複驗。探索完成後清理暫存目錄。

## MCP 按需啟用

Codex CLI 只載入已信任專案的[共用設定](../../../.codex/config.toml)。在使用者設定中只信任已審查的儲存庫絕對路徑。從專案根目錄執行 `codex mcp list` 檢查有效設定，另以工具清單或授權查詢確認連線。

專案預設只啟用 `openai-docs`。每個按需服務各用一次 `-c`，只影響本次工作階段。

```sh
codex -c 'mcp_servers.github.enabled=true' -c 'mcp_servers.context7.enabled=true'
```

只需其中一項時保留對應參數。其他按需服務可將名稱換成 `tanstack-source`、`firebase`、`shadcn`、`repomix` 或 `graphify`。Graphify 須先備妥 `uv` 與對應版本的圖譜。開關僅控制 MCP，不影響 CLI、Emulator 或 CI。

### 外部文件、技能與來源封裝

- Context7：從實際匯入端及鎖檔核對版本，以服務當前 tools/list 選擇參數；僅提交公開套件名、版本及 API 問題，不送程式碼、憑證或使用者資料。找不到相符版本時查官方標籤、安裝來源或 CLI 說明，回查本地設定並實測；記錄版本、來源及待證能力。[官方儲存庫](https://github.com/upstash/context7)
- Repomix：僅在需整批閱讀同一問題的來源、契約、測試及設定時使用；MCP／CLI 版本以[設定](../../../.codex/config.toml)為準。使用 `--include`、必要的 `--ignore`，保留預設忽略及敏感掃描；核對收錄路徑、大小和掃描結果。單次用 `--stdout`，需保留則存於 Git 忽略的 `.data/` 子目錄（先建立目錄）。排除憑證、個資、產物及快取後才共用；最終回查當前原始碼、Git diff 與適用測試。[CLI 選項](https://repomix.com/guide/command-line-options)
- Skills：按需載入外部技能及必要參考，核對版本、權限與環境；TanStack 隨套件發布的技能依 [Intent](../stack/tanstack.md#intent)。外部技能管理依[技能鎖檔](../../../skills-lock.json)與 pnpm 鎖定 CLI。安裝或更新前核對來源、授權、內容、工具權限及提交／路徑／雜湊；缺少鎖定副本先用 `pnpm exec skills install --frozen-lockfile --dry-run`，確需復原才移除 dry-run，再核對 `pnpm exec skills list` 並確認 Codex 可載入。不是一般開發固定前置。[官方文件](https://developers.openai.com/codex/skills)

## 執行與觀察

使用 [package.json](../../../package.json) 的具名命令與 [pnpm 驗收入口](pnpm.md#驗收入口)。先判斷待證明的主張，再選擇證據；不新增通用驗收編排器。

| 問題               | 現有觀察入口                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| 依賴、契約或所有權 | [AST](../verification/ast.md)、架構檢查及來源公開契約                                                   |
| 型別與引用         | [TypeScript LSP](../tooling/typescript-native-lsp.md)、typecheck                                        |
| 資料、授權及交易   | [Firebase Emulator](../integrations/firebase.md)、定向整合案例                                          |
| LINE 行為          | [LINE 指南](../integrations/line/README.md)、[LIFF Mock](../integrations/line/liff-mock.md)及既有模擬器 |
| UI 行為            | [Playwright](../verification/playwright.md)、DOM、截圖及正式操作結果                                    |
| 遠端失敗           | [GitHub](github.md) 的對應 SHA、job、step 與日誌                                                        |

需要並行寫入時使用獨立工作樹；啟動服務前核對資料環境、連接埠、程序及產物位置，無法確認隔離時依序執行。不要使用正式憑證或自行擴大權限。保留首個可操作錯誤及相關日誌；區分環境、契約與業務失敗，修正後按影響範圍重跑。不得將未執行的檢查視為通過。

## 任務延續

短任務使用當前工作階段即可。跨工作階段或需要交接的複雜任務，優先沿用既有 Issue、已授權的 PR 或任務紀錄；只在沒有合適入口且確有需要時建立具名計畫，按文件主要責任安置。暫存診斷產物依既有工具指南保留。

交接資訊只需足以恢復工作：

- 目標、範圍、基準及工作分支；
- 已確認的所有權、決策及來源連結；
- 已完成改動、剩餘切片與阻礙；
- 已執行命令、退出碼、證據位置與未覆蓋範圍。

恢復時重新核對 Git 差異與證據基準，避免重做已有有效證據的工作。長期業務或架構決策回寫來源章程或現行架構規範，未決事項留在來源的生效條件，歷史理由由 Git 保存；不讓任務紀錄成為第二套規格。

## 持續改善工作環境

遇到可重現的代理失敗，先辨認缺少的是導航、語意、工具、執行環境、診斷或機械化約束。修正最接近原因的既有構件，而非增加全庫 Prompt。

| 缺口               | 優先改善位置                         |
| ------------------ | ------------------------------------ |
| 找不到所有者或入口 | 來源章程、Domain Map、README         |
| 重複性專項工作     | 既有 Skill 或具名原生命令            |
| 可確定判斷的違規   | 現有架構、型別、契約或測試檢查       |
| 錯誤難以定位       | 來源診斷、路徑、規則與原始錯誤       |
| 文件或圖譜過時     | 來源文件與基準資訊                   |
| 開發流程過慢       | 先量測實際命令與階段，再消除重複工作 |

規則應保留最接近其責任的單一來源；AGENTS.md 只放必要約束與導航，詳細方法按需查閱。清理範圍依實際問題與風險決定，不額外建立常駐代理、排程、生成器或重複檢查。速度改善須有同條件量測，不以刪減安全或業務驗收換取速度。

## 官方參考

- [Harness engineering](https://openai.com/index/harness-engineering/)
- [Rethinking skills and prompts for GPT-6 Astra](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)
- [Codex AGENTS.md](https://developers.openai.com/codex/guides/agents-md/)
- [Codex Skills](https://developers.openai.com/codex/skills/)

## 工作資源與收尾

- **MUST NOT** Terminate, reset or clean up another task’s processes, environments or data when working with mocks, or another task’s resources (including environments) when working with scripts or tests.

- 多個任務同時寫入時各用獨立工作樹。推送前核對目標分支及全部待推送提交，推送後比對遠端分支與預期提交；不覆蓋其他任務變更。
- 啟動測試的任務須等待最外層程序退出，記錄退出碼並保留診斷所需日誌；尚未退出不得宣稱測試完成。
- 建立臨時工作樹、stash 或副本的任務負責回收。清理前確認使用者變更可還原、所需產物已保存且無程序占用；清理後核對結果。需要保留時交代位置、負責任務與回收條件。
