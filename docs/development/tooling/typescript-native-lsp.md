# TypeScript 7 原生語意化開發（Native Semantic Development）

以專案鎖定的 TypeScript 原生編譯器、語言伺服器與 API，從業務意圖、來源契約及實際消費者定位必要的程式碼，支援功能開發、缺陷修正、程式碼審查、依賴分析與確定性重構。工具是取證及修改手段，不是業務規格、架構權威或完成條件。

本指南延伸 [基礎模型](../foundations/foundational-models.md) 與 [Codex 開發方法](../workflow/codex.md#根因與漸進精簡)，不另立固定工作流程。權威依適用 AGENTS.md、來源 Context、[現行架構](../architecture.md)及公開契約；驗收依 [pnpm 指南](../workflow/pnpm.md#驗收入口)。

## 從業務語意推導實作

決策方向為 Business → Architecture → Technology → Verification。以第一性原理、KISS、YAGNI、DRY、Occam's Razor、80/20、Native First 與 Single Source of Truth 判斷必要行為及實作，優先移除非必要機制、重用既有能力、整合相同語意、簡化必要實作；有可驗證需求才新增構件。

業務任務先從 [Operation 清冊](../operations.md)、[Domain Map](../../../src/contexts/domain-map.md) 與 [來源 Context](../../../src/contexts/README.md) 定位權威，確認適用的七項業務操作語意：

- Actor：誰在操作？可信身分如何建立？
- Resource：操作哪個資源？穩定識別、所有者與作用域為何？
- Action：執行哪個具名行為？是查詢或異動？
- Authorization：對當前資源是否具有操作資格？
- Policy：是否符合來源業務規則、不變量及前置條件？
- State：成功、拒絕、衝突或結果不確定時，狀態如何呈現或改變？
- Event：實際成立了什麼事實？是否需要獨立消費者或投遞？

以 [七項業務操作語意](../foundations/foundational-models.md#business-model七項業務操作語意)及 [用例語意驗收](../verification/use-case-semantics.md) 為判斷依據。這些維度不是固定物件、型別、類別、檔案或架構層；純技術及呈現任務不需要虛構業務操作。由業務所有權及不變量決定責任、公開契約、依賴與一致性邊界，再從實際呼叫端定位實作。

語意一致不是讓所有程式碼長得一樣。判斷可否整合時，除了型別與輸入輸出，還要比較所有權、信任邊界、授權、政策、狀態轉移、錯誤語意、交易、重送、生命週期、載入邊界、副作用及公開相容性。同一業務知識保留一致的權威定義；不同來源的獨立行為即使結構相同，也不因此合併。

## 鎖定版本與原生能力

版本以 [package.json](../../../package.json)、鎖檔與實際安裝結果為準。現行 TypeScript 7.1.1-rc提供原生 LSP、Compiler API、AST、Type Guards 與 Factory；不需另一份 TypeScript、專用雲端 Snapshot 或全域工具鏈。需要可執行環境時依 [環境準備](../workflow/pnpm.md#新工作階段的環境準備) 使用隔離工作樹及鎖定依賴。

在儲存庫根目錄確認：

```sh
node --version
pnpm --version
pnpm exec tsc --version
node -p 'JSON.stringify(require("typescript/package.json").exports, null, 2)'
```

TypeScript 7.1.1-rc 的能力及入口：

- LSP：`pnpm exec tsc --lsp --stdio`，由 typescript-go 提供符號、型別、定義、引用、診斷與支援的語意編輯。
- Synchronous Compiler API：`typescript/sync`，以專案及型別檢查器取得 AST、符號、型別、診斷及程式資訊。
- Asynchronous Compiler API：`typescript/async`，適用需要非同步整合的工具；依該版宣告與實際呼叫確認可用方法，不為此另建服務。
- AST：`typescript/ast`，提供 SyntaxKind、節點資訊及遍歷能力。
- Type Guards：`typescript/ast/is`，精確辨識宣告、運算式、匯入、再匯出、字串等節點。
- Factory：`typescript/ast/factory`，建立或更新語法節點。
- Scanner 與 Visitor：`typescript/ast/scanner`、`typescript/ast/visitor`，按語法掃描或遍歷需求選用。

`unstable` 表示 API 相容性尚不穩定。升級時重新檢查實際 exports、套件內型別宣告與最小可執行案例；不把其他版本的 API 路徑或方法簽章套用到目前版本。Node、pnpm 與專案 TypeScript 沿用同一工作樹的環境，不以 RC 診斷取代正式驗收。

## 語意優先的工具選擇

Semantic → Structural → Textual 是證據與修改精度的優先原則，不是每項任務必跑的三個階段。選擇最小充分工具：

- 已知字串、路徑、Operation ID、設定鍵或文件位置：以 `rg`、`git grep` 等搜尋定位；搜尋結果不是符號引用證明。
- 同名符號、別名、定義、型別、引用、重新命名與跨檔案影響：優先使用 Native LSP。
- 專案級符號、型別、可指派性、AST 與重複模式：使用原生 Compiler API；需要精確語法分類時使用 AST Type Guards。
- 可安全重複的跨檔案變更：使用 LSP WorkspaceEdit；超出其能力時使用具明確節點及前置條件的 AST Factory／Codemod，保留未涉及的原始文字。
- 簡單而局部的語法候選可沿用既有 [ast-grep](../verification/ast.md#ast-grep-語法搜尋)；跨域拓撲不明才使用 [Graphify](graphify.md)，再以當前工作樹的 LSP／Compiler API 查證。
- 單次分析優先使用臨時命令或腳本；不把分析工具、符號索引、RC 套件或通用重構框架加入產品依賴。現有能力不足時才評估第三方工具。

正規表示式與文字替換不承擔語法或語意判定，不對涉及符號、型別、作用域或語法結構的程式碼做無差別全庫替換。

## Native LSP：符號、型別與引用

若客戶端支援自訂 LSP 指令，以儲存庫為工作區根目錄啟動：

```sh
pnpm exec tsc --lsp --stdio
```

客戶端送出 `initialize`，核對 `serverInfo.name`、`serverInfo.version`、伺服器 capabilities 與協商的位置編碼。完成 `initialized` 及必要的 `textDocument/didOpen`／`didChange` 同步；使用編輯器時核對實際選取的專案 TypeScript。依需求使用：

- `textDocument/definition`、`textDocument/typeDefinition`、`textDocument/hover`：從真實呼叫點辨認宣告、來源型別與使用意圖。
- `textDocument/references`、`textDocument/implementation`：解析消費者、實作、別名及跨檔案影響。
- `textDocument/documentSymbol`、`workspace/symbol`、`textDocument/diagnostic`：依實際宣告能力輔助定位及診斷。
- `textDocument/prepareRename`、`textDocument/rename`、`textDocument/codeAction`：在能力支援時取得候選編輯，審查後才套用。

由 Definition 追到所有權，從 References 追到消費者，再核對實際匯入、再匯出、公開 Operation、組裝根與正式入口。LSP 沒有找到引用，不代表沒有動態字串、檔案路由、反射、執行期注入、事件訂閱、生成程式或外部消費者。這些關係另查原始碼、框架接線、契約及測試。

LSP 診斷與符號查詢依文件及伺服器能力而定，不假設支援完整工作區診斷。客戶端無法啟動時，使用 [TypeScript CLI](../standards/typescript.md) 查專案與解析結果，搭配原生 Compiler API 或原始碼回查。結束自有 LSP 程序時送出 `shutdown` 與 `exit`。

## Compiler API、AST 與 Factory

TypeScript 7.1.1-rc 使用 `API.createSnapshot({ openProjects: [...] })` 取得現行專案分析狀態。此處的 Snapshot 是 Compiler API 的專案狀態物件，與 Upstash 或其他雲端環境 Snapshot 無關。以 `project.program` 取得原生 AST 與診斷，以 `project.checker` 查符號與型別；工作樹變更後更新專案狀態或重新開啟分析，並釋放自有資源。

以下為唯讀查證範例，從儲存庫根目錄以鎖定版 Node 執行，按任務替換目標檔案。先依專案需要產生生成檔與型別：

```sh
pnpm i18n:compile

node --input-type=module - <<'JS'
import { API } from 'typescript/sync'
import { isFunctionDeclaration } from 'typescript/ast/is'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const api = new API()
const config = resolve('tsconfig.json')
const file = resolve('src/app/layouts/repository/section-layout.tsx')
let snapshot
try {
  snapshot = api.createSnapshot({ openProjects: [config] })
  const project = snapshot.getConfiguredProject(config)
  if (!project) throw new Error('Project not found')
  const { program, checker } = project
  const source = program.getSourceFile(file)
  if (!source || source.text !== readFileSync(file, 'utf8')) {
    throw new Error('Source unavailable or stale')
  }
  const declaration = source.statements.find(isFunctionDeclaration)
  if (!declaration?.name) throw new Error('Named function not found')
  const symbol = checker.getSymbolAtLocation(declaration.name)
  const type = checker.getTypeAtLocation(declaration.name)
  if (!symbol || !type) throw new Error('Symbol or type unavailable')
  console.log({ symbol: symbol.name, hasType: Boolean(type) })
} finally {
  snapshot?.dispose()
  api.close()
}
JS
```

專案掃描可由 `program.getRootFileNames()`、`program.getSourceFileNames()` 與 Git 追蹤檔案清冊界定範圍；三者不等同。納入本輪新增、刪除及重新命名的檔案，明確區分產品來源、測試、生成檔、第三方及設定。使用 `program.getSourceFile(file)`、`source.statements`、`node.forEachChild` 和 Type Guards 遍歷目標；使用 `checker.getSymbolAtLocation`、`checker.getTypeAtLocation` 及適用的型別關係驗證其含義。雙向可指派也只證明型別相容，不能證明業務行為等價。

診斷可依需要查詢 `program.getConfigFileParsingDiagnostics()`、`getProgramDiagnostics()`、`getGlobalDiagnostics()`、`getSyntacticDiagnostics()` 與 `getSemanticDiagnostics()`；正式型別驗收仍使用 [TypeScript 指南](../standards/typescript.md)中的 `pnpm typecheck`。

AST Factory 用於建立或更新已確認的節點。例如使用 `createStringLiteral(newSpecifier, TokenFlags.None)` 與 `updateImportDeclaration(node, node.modifiers, node.importClause, literal, node.attributes)` 更新靜態匯入的 moduleSpecifier，其中 TokenFlags 來自 `typescript/ast`。先以 `isImportDeclaration`、`isStringLiteral` 及解析後的目標模組確認編輯範圍，再用原節點位置（`getStart(source)`、`end`）套用必要的最小文字差異；不以重新列印整份檔案代替局部更新。

Factory 建立語法，不自動理解業務、更新其他消費者或保證保留註解及格式。新的型別、呼叫、匯出、路徑及其執行期影響仍需重新解析、診斷及驗收。

## 確定性修改與語意收斂

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Resolve["核對符號、引用與語法節點"] --> Preview["預覽 WorkspaceEdit 或 AST 差異"]
    Preview --> Valid{"版本、範圍與命中數都符合？"}
    Valid -->|否| Stop["停止寫入並重新定位"]
    Stop --> Resolve
    Valid -->|是| Apply["同檔非重疊編輯由後向前套用"]
    Apply --> Verify["重查定義、引用、診斷與消費者"]
    Verify --> Repeat{"相同轉換再次執行"}
    Repeat -->|無差異或明確拒絕| Done["核對驗收證據"]
    Repeat -->|仍有非預期差異| Stop
```

- **MUST** For automated TypeScript refactors, verify target symbols and syntax with the pinned native toolchain, preview deterministic edits, reject stale or unexpected matches and recheck affected consumers after applying.

對一般開發、缺陷修正與重構，在目前任務範圍追查根因、實際責任及反向依賴；全庫重構才列舉全庫作用域並使用一致的候選判準。依收益、影響及風險選擇可獨立驗收的小切片，不要求無條件全庫掃描。

候選分析可辨認無使用或已淘汰的實作、重複業務知識、重複型別或契約、不同名稱的同一語意、無實質責任的轉匯出／Wrapper／DTO／Mapper、過度抽象、平行資料路徑、無必要的檔案拆分及依賴方向偏差。結構或文字指紋、短檔案、引用數及類似命名只提供候選，不作為刪除或整合的充分證據。

判斷時問：是否有獨立且必要的責任？是否已有相同權威或等價能力？誰是靜態及執行期消費者？直接重用、刪除或整合是否保留所有契約及隔離邊界？是否真正降低總系統複雜度、載入成本或維護成本？

修改前後的證據及寫入控制：

- 核對 Git 目標分支、基準 SHA、工作樹及其他任務修改；依授權操作，不擅自建立／切換分支或建立 PR。讀取適用局部規則，保存必要基準與候選影響範圍。
- WorkspaceEdit 優先。檢查 `changes` 或 `documentChanges`、目標 URI、文件版本、協商位置編碼（本版實測 UTF-16）、來源內容及編輯範圍。檔案建立、刪除或移動另確認其操作與授權，不將 resource operation 當作一般文字修改。
- AST/Codemod 明確指定目標節點、解析到的符號或模組、預期命中數、修改前內容及必要後置條件；先計算完整差異，拒絕過時來源、越界路徑、重疊編輯與不符前置條件的操作。
- 保留原有未涉及的程式碼、有效註解與格式。多檔案寫入不是原子交易；使用可回滾的隔離切片及 Git 差異，失敗只還原本任務所擁有的變更。
- 更新必要消費者、匯入路徑、型別、生成來源、正式入口、測試及來源文件。生成檔依既有工具更新，不手動修改生成結果。重新查 Definition、References、診斷及受影響依賴，檢查舊引用和殘留轉接層。
- 固定基準、輸入與操作，確認編輯可重現。前置條件失效時明確拒絕。

不因檔案短或只轉匯出便合併必要公開面；不因 Port 簽章相同便合併不同 Context 的責任；不以泛化 Handler、增加抽象層或放寬型別換取表面 DRY。原始碼數量是輔助指標，正確性、安全、業務語意、公開契約及架構邊界優先。

### 批量更名具名函式

[refactor:rename](../../../scripts/dev/rename.ts) 將原生 Checker 與 AST 用於重複出現的跨檔更名。適用於單一頂層具名匯出函式、無別名的具名匯入與再匯出、直接呼叫。從工作區根目錄執行，使用 Git 追蹤的相對路徑與 ASCII 識別字。

以下只預覽現有案例，未授權更改這項公開契約。

```sh
pnpm i18n:compile
pnpm refactor:rename src/contexts/repository/domain/daily-digest/digest-items.ts dueDigestItems selectDigestItems
```

<a id="diagram-02"></a>

```mermaid
flowchart TD
    A["預覽按路徑、檔內倒序列行號、UTF-16 位移及替換"] --> B["核對宣告、全命中、外部消費者、局部規則及契約相容性"]
    B -->|隔離、無並行寫入、審查通過| C["原命令加 --apply 與預覽 SHA256"]
    C --> D["重算計畫 → 記憶體覆蓋查全專案診斷 → 逐檔核對原文"]
    D -->|不支援的引用、同檔衝突、摘要過期或診斷錯誤| E["停止，非零退出"]
    D -->|通過| F["逐檔套用並依下節驗收"]
```

摘要涵蓋目標、原文、位置及結果。僅分析根 tsconfig 的 TypeScript，動態鍵、反射和外部引用須另查。複雜別名、物件簡寫及其他結構用原生 LSP 審查。多檔寫入非原子，I/O 失敗查實際差異。套用後拒絕舊宣告。

可用 `node --test tests/architecture/rename.test.mjs` 執行[隔離案例](../../../tests/architecture/rename.test.mjs)，不修改產品來源。

## 驗證、取捨與交付

依 [pnpm 驗收入口](../workflow/pnpm.md#驗收入口)及影響範圍選最小充分的獨立證據；不建立另一套永久性驗收流程：

- 型別與符號：`pnpm typecheck`，搭配實際 LSP／Compiler API 查證受影響的定義、型別與引用。
- 結構、依賴與公開契約：`pnpm check:architecture`（含契約檢查），按需使用 `pnpm check:api-docs`。既有 [AST 架構檢查](../verification/ast.md) 仍使用專案鎖定的 Vite parseSync；原生 AST 分析不取代它。
- 程式碼品質：適用 Lint、`pnpm format:write`／`pnpm format:check`、`git diff --check` 與 Git Diff 審查；必要時按檔案精準選測。
- 執行期及業務：`pnpm test` 或受影響的具名測試，按 [用例語意驗收](../verification/use-case-semantics.md) 檢查正式入口、授權、拒絕後狀態、重讀、交易、並行、重送及外部副作用。
- UI、路由與載入邊界：適用瀏覽器案例、`pnpm build`、`pnpm check:bundle`、`pnpm check:build-smoke`，依 [Vite 指南](../stack/vite.md#建置與驗收) 證明本輪產物及實際載入成本。

失敗時以相同環境與驗收條件重現基準，區分既有缺陷、環境問題與修改引入的回歸。不能透過放寬型別、授權、Bundle 預算、停用檢查或弱化測試掩蓋失敗。測試期待值與來源契約有可證明的落差時，修正錯誤期待並驗證原行為；不要直接以當前實作輸出決定正確結果。

例如 [RepositorySectionLayout](../../../src/app/layouts/repository/section-layout.tsx) 的整合曾以 TypeScript 7.0.2 原生 LSP 與 AST 確認兩個外框的等價責任及全部消費者；同輪對 Issues 視圖模組的整合雖減少檔案，卻造成首頁 Bundle 預算回歸，因此保留原有載入邊界。這是歷史決策案例，不是目前工作樹的驗收結果。[實際變更](https://github.com/963sup/app-line-mini/commit/60a04b7728c8f109dc647d4bd2794763fa8326f5)。

交付依 [Codex 指南](../workflow/codex.md#工作資源與收尾) 記錄基準、修改範圍、主要語意決策、相關證據、命令與退出碼、未驗證範圍及阻礙。全庫審查另報告實際涵蓋的檔案／Context、未能分析的部分，以及同範圍、同口徑的檔案、程式碼、重複責任與依賴比較；不將候選數量或 LOC 當作完成證明。驗收未達標的修改先修正或保留原實作，依實際權限交付並清理自有暫存資源。

[專案 TypeScript 設定](../../../tsconfig.json) · [Microsoft 原生實作](https://github.com/microsoft/typescript-go) · [Language Server Protocol](https://microsoft.github.io/language-server-protocol/)
