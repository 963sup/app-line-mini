# AST 架構檢查

`pnpm check:architecture` 依序執行 `pnpm i18n:compile`、`node tests/architecture/architecture.ts` 與 `pnpm check:contracts`。依首個失敗階段選用對應命令重現。直接執行 AST 或 `--view` 前須有同一工作樹的現行 i18n 產物；乾淨 checkout 或訊息變更後先執行 `pnpm i18n:compile`，避免將缺少生成模組誤判為架構違規。[命令定義](../../../package.json)

模組依賴方向、公開入口、跨 Feature／Context 依賴與模組循環由鎖定版 dependency-cruiser 及根目錄 `.dependency-cruiser.mjs` 的宣告式規則檢查。可用 `pnpm check:dependencies` 單獨檢查；完整架構驗收直接使用同一份解析結果；AST 只提供原始匯入語法與語意證據，未掃描的來源模組或無法解析的程式碼匯入直接拒絕，不再另建 TypeScript 模組解析器。

架構檢查核對公開契約與 Port 的依賴方向。傳輸不得經 Context 用例或持久化入口繞過 Bootstrap。純契約與 Port 不可匯入用例、協調服務或用例入口。公開簽章由原生編譯器產生宣告後遞迴核對，涵蓋 Operation 的 Schema 與具名入口。

鎖定版 Vite 的 `parseSync` 仍負責模組圖無法等價辨識的語意，包括型別與執行期匯入區分、傳遞載入邊界、Context 聚合依賴、Firestore 集合所有權、交易與查詢鍵及操作接線。專案型別檢查使用 `pnpm typecheck`。編譯器與依賴分析工具的版本依 `package.json` 和[鎖檔](../../../pnpm-lock.yaml)核對。升級時應重新核對相容性與依賴圖覆蓋。

Firestore 原生交易只允許在 [共用執行器](../../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts) 開啟。AST 核對 SDK 接收者、具名別名與命名空間引用，禁止 Bootstrap 直接開交易或建立交易範圍。 Bootstrap 亦不得直接讀寫集合、文件或經既有文件引用執行原生交易讀寫，即使無法解析集合路徑；具名 Admin Provider 的 ReturnType（包括型別匯入）及交易範圍的字面成員／解構鍵（含計算式字串常值）仍識別為原生接收者。

Bootstrap 與 `src/adapters` 全目錄另用鎖定版 TypeScript Native 的型別檢查器追蹤交易符號和回呼參數。即使經別名、轉匯出或上下文推斷，接線也不能取得原生交易。動態產生或擦除型別的 JavaScript 仍需檢視實際呼叫端及交易測試。

## 組裝與通道的領域邊界

Bootstrap 與 `src/adapters` 可以傳遞來源公開型別與能力，不能自行執行 Domain 函式、建構領域物件或以領域函式處理模板。由 Application 呼叫來源規則。技術格式檢查留在通道。持久化實作在同一次交易內套用來源條件的責任，另依[權責矩陣](../architecture.md#權責與驗收)與來源測試核對。

[架構檢查](../../../tests/architecture/architecture.ts)向 TypeScript Native 查詢呼叫簽章的宣告位置，包含公開契約的別名、轉匯出、具型別動態匯入、內建 call／apply 與標準函式庫方法明訂的回呼參數（含第二參數及可空回呼）。CommonJS require 會抹去型別，取得公開 Domain 函式時須改用具型別匯入。泛型容器保存函式、注入具名 Port 或同名的本地函式不構成直接呼叫。交易檢查遞迴追蹤匿名物件欄位及聯合型別，防止以巢狀依賴傳出原生交易。自訂高階函式與已抹除型別的回呼仍須追查實際執行者。

審查時從拒絕、版本與提交結果反查來源。手寫的重複條件、型別抹除、跨回呼的間接呼叫與外部效果時序，必須對照來源契約與正式入口測試。靜態通過無法證明所有業務決策已歸位。

## 既有例外與圖表核對

既有窄範圍例外包含 Workspace Shell 的 `QueryClient`／`QueryClientProvider` 匯入、Rich Menu `grid.ts` 的 Bot SDK 型別，以及 LIFF 初始化、Mini App 驗證與 Session 的 Firebase 本機模式動態 Mock。Project／Repository 父 Layout 的具名公開容器 Loader RPC 由 dependency-cruiser 驗證精確來源與目標，Loader 是否只讀仍須沿呼叫端核對。Workflow 即使經合法 Feature 入口取得能力，也須核對局部查詢與異動是否由 Feature 持有。[檢查實作](../../../tests/architecture/architecture.ts)

全庫圖表清冊同樣由架構入口驗收：讀取 Markdown AST 與獨立 Mermaid 圖源，核對指定路徑各一張總覽圖，拒絕缺少固定錨點、重複圖源、孤立 .mmd 及過期清冊。圖表索引治理詳見[圖表權威規則](../tooling/mermaid.md)。此檢查不替代 Mermaid 渲染、原有依賴圖邊的比對或業務用例測試。

## 指令繼承與文件驗證

[指令鏈](../../../tests/architecture/instruction-chain.ts)逐層選用同目錄 override 或正式規則，累計 UTF-8 位元組及分隔符，上限 32 KiB。根、src、各來源層、Context 與指定 Adapter 必須保留正式規則。臨時覆蓋需說明遷移目的及「移除條件」或「Removal condition」，同層有正式指引時直接連結該檔並要求沿用。禁止空白覆蓋。正式規則須有 MUST 或 MUST NOT。逐鏈拒絕文字完全相同的強制條款，同層兄弟目錄互不繼承。檢查全部 Markdown 本地連結、標題及經其他文件返回規則的循環。語意衝突、重複權威和撤除時機仍須逐層審查。

## 程式碼精簡分析

- `pnpm analyze:knip` 先產生 i18n 模組，再檢查未使用檔案、匯出、型別及依賴。請從專案根目錄執行。Playwright 透過明列入口避免載入需要 Emulator 的設定。
  - [Knip 設定](../../../knip.json) 將 Worker、RPC、Firebase 檢查、Node 全域測試設定與 LINE 型別測試列為獨立入口。CSS 匯入也參與依賴分析。
  - [Context 公開契約](../../../src/contexts/README.md#公開入口)、[Bootstrap 公開入口](../../../src/bootstrap/README.md#公開入口)、[已登記的 IAM 與 Repository 伺服器契約](../operations.md)、[LINE 協定及管理工具](../../../src/infrastructure/integrations/line/README.md) 與 [shadcn 元件庫](../../../src/shadcn/README.md) 有獨立的使用者與保留範圍。Knip 預設保留入口匯出。審查公開面時，可另跑 `pnpm exec knip --include-entry-exports`，逐項核對相容性。
  - `@inlang/plugin-message-format` 由 [Inlang 設定](../../../project.inlang/settings.json) 載入。`ast-grep`、[TanStack CLI、Router CLI 與 Intent](../stack/tanstack.md) 和 [skills](../workflow/codex.md#外部文件技能與來源封裝) 由開發者手動執行。`cloudflared` 是外部安裝的隧道工具。這些具名例外只適用於相應工具，停用時一併移除。
- `pnpm analyze:duplication`：以 `.jscpd.json` 掃描 `src/app`，至少 5 行且 50 tokens，排除生成程式碼；JSON 報告位於 `.data/governance/jscpd/`。
- 分析結果只是重構候選，不直接視為應刪程式碼。先核對公開契約、動態入口、來源所有權、測試及載入語意，確認後才移除或整合。

## ast-grep 語法搜尋

依鎖定的 `@ast-grep/cli` 找候選匯入、呼叫與 JSX 形狀，先用已知正例驗證模式，再擴大範圍。Tree-sitter 不證明真實符號身分；同名、別名及轉接用 LSP 查證。零命中先核對語言、模式及忽略範圍；批量修改前檢查正反例，修改後核對完整 diff。

```sh
pnpm exec ast-grep run --lang typescript -p 'createServerFn($$$ARGS)' src/contexts
```

單引號保留 metavariable，TSX 使用 tsx；解析疑問用 `--debug-query=pattern`。既有 YAML 規則用 `pnpm exec ast-grep scan --rule path/to/rule.yml src`。安裝診斷用 `pnpm exec ast-grep --version`，postinstall 依 [pnpm 政策](../workflow/pnpm.md)。[官方 CLI](https://ast-grep.github.io/reference/cli/run.html)

## 從診斷追到來源

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Fail{"check:architecture 首次失敗在哪裡？"}
    Fail -->|i18n:compile| Messages["核對訊息與當前生成產物"]
    Fail -->|architecture.ts| Evidence{"需要哪種證據？"}
    Fail -->|check:contracts| Contract["比對操作契約、Adapter 和清冊"]
    Evidence -->|依賴方向| Graph["查 dependency-cruiser 解析結果"]
    Evidence -->|語法與符號| AST["查 AST，必要時以 LSP 解析"]
    Evidence -->|執行期授權| Runtime["從正式入口驗證分派、授權、交易與併發"]
```

- 從失敗訊息的來源檔與位置檢查匯入、再匯出、呼叫與接線。沿正式入口追到用例或 Adapter，依[根層指引](../architecture.md)確認所有權與應允許的依賴。
- 命名檢查涵蓋 Context Command、Query、輸入模組與內部 Composition 的值匯出。以來源 Context 的[命名規則](../../../src/contexts/README.md#命名規範)核對業務詞根。
- 依上述生成前置條件，用 `node tests/architecture/architecture.ts --view` 取得有向架構 JSON，輸出前仍會執行檢查。依賴邊由使用端到解析出的模組，集合所有權源自各 Context 的 `firestore-collections.json`。可辨識的呼叫和行號用於回查證據。[圖譜比對流程](../tooling/graphify.md#有向業務架構視圖)
- [ast-grep 語法搜尋](#ast-grep-語法搜尋) · [LSP 接收者與匯入解析](../tooling/typescript-native-lsp.md) · [隔離測試](../integrations/firebase.md)

優先修正來源的依賴或責任歸屬。規則本身需要調整時，用既有驗收入口及 `node --test tests/architecture/source-ast.test.mjs` 核對語法正反例，再重跑受影響的架構測試。

[架構驗收入口](../../../tests/architecture/architecture.ts) · [Vite 版本](../stack/vite.md) · [Vite 8.4.1 匯出](https://github.com/vitejs/vite/blob/v8.4.1/packages/vite/src/node/index.ts)
