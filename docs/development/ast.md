# AST 架構檢查

`pnpm check:architecture` 依序執行 `pnpm i18n:compile`、`node tests/architecture/architecture.ts` 與 `pnpm check:contracts`。依首個失敗階段選用對應命令重現。直接執行 AST 或 `--view` 前須有同一工作樹的現行 i18n 產物；乾淨 checkout 或訊息變更後先執行 `pnpm i18n:compile`，避免將缺少生成模組誤判為架構違規。[命令定義](../../package.json)

模組依賴方向、公開入口、跨 Feature／Context 依賴與模組循環由鎖定版 dependency-cruiser 及根目錄 `.dependency-cruiser.mjs` 的宣告式規則檢查。可用 `pnpm check:dependencies` 單獨檢查；完整架構驗收直接使用同一份解析結果；AST 只提供原始匯入語法與語意證據，未掃描的來源模組或無法解析的程式碼匯入直接拒絕，不再另建 TypeScript 模組解析器。

鎖定版 Vite 的 `parseSync` 仍負責模組圖無法等價辨識的語意，包括型別與執行期匯入區分、傳遞載入邊界、Context 聚合依賴、Firestore 集合所有權、交易與查詢鍵及操作接線。TypeScript 7.0.2 仍是專案型別檢查工具；dependency-cruiser 18.9.1 因不支援該編譯器版本，經 pnpm package extension 使用隔離的 TypeScript 6.0.3 解析器。升級時應重新核對相容性與依賴圖覆蓋。

既有窄範圍例外包含 Workspace Shell 的 `QueryClient`／`QueryClientProvider` 匯入、Rich Menu `grid.ts` 的 Bot SDK 型別，以及 LIFF 初始化、Mini App 驗證與 Session 的 Firebase 本機模式動態 Mock。Project／Repository 父 Layout 的具名公開容器 Loader RPC 由 dependency-cruiser 驗證精確來源與目標，Loader 是否只讀仍須沿呼叫端核對。Workflow 即使經合法 Feature 入口取得能力，也須核對局部查詢與異動是否由 Feature 持有。[檢查實作](../../tests/architecture/architecture.ts)

## 程式碼精簡分析

- `pnpm analyze:knip` 先產生 i18n 模組，再檢查未使用檔案、匯出、型別及依賴。請從專案根目錄執行。Playwright 透過明列入口避免載入需要 Emulator 的設定。
  - [Knip 設定](../../knip.json) 將 Worker、RPC、Firebase 檢查、Node 全域測試設定與 LINE 型別測試列為獨立入口。CSS 匯入也參與依賴分析。
  - [Context 公開契約](../../src/contexts/README.md#公開入口)、[Bootstrap 公開入口](../../src/bootstrap/README.md#公開入口)、[已登記的 IAM 與 Repository 伺服器契約](operations.md)、[LINE 協定及管理工具](../../src/infrastructure/integrations/line/README.md) 與 [shadcn 元件庫](../../src/shadcn/README.md) 有獨立的使用者與保留範圍。Knip 預設保留入口匯出。審查公開面時，可另跑 `pnpm exec knip --include-entry-exports`，逐項核對相容性。
  - `@inlang/plugin-message-format` 由 [Inlang 設定](../../project.inlang/settings.json) 載入。[ast-grep](ast-grep.md)、[TanStack CLI、Router CLI 與 Intent](tanstack.md) 和 [skills](skills.md) 由開發者手動執行。`cloudflared` 是外部安裝的隧道工具。這些具名例外只適用於相應工具，停用時一併移除。
- `pnpm analyze:duplication`：以 `.jscpd.json` 掃描 `src/app`，至少 5 行且 50 tokens，排除生成程式碼；JSON 報告位於 `.data/governance/jscpd/`。
- 分析結果只是重構候選，不直接視為應刪程式碼。先核對公開契約、動態入口、來源所有權、測試及載入語意，確認後才移除或整合。

## 從診斷追到來源

- 從失敗訊息的來源檔與位置檢查匯入、再匯出、呼叫與接線。沿正式入口追到用例或 Adapter，依[根層指引](architecture.md)確認所有權與應允許的依賴。
- 命名檢查涵蓋 Context Command、Query、輸入模組與內部 Composition 的值匯出。以來源 Context 的[命名規則](../../src/contexts/README.md#命名規範)核對業務詞根。
- 依上述生成前置條件，用 `node tests/architecture/architecture.ts --view` 取得有向架構 JSON，輸出前仍會執行檢查。依賴邊由使用端到解析出的模組，集合所有權源自各 Context 的 `firestore-collections.json`。可辨識的呼叫和行號用於回查證據。[圖譜比對流程](graphify.md#有向業務架構視圖)
- 單次查找語法形狀使用 [ast-grep](ast-grep.md)。需要確認接收者型別或匯入解析時用 [LSP](typescript-native-lsp.md)。執行期分派、授權、交易及併發從用例與[隔離測試](firebase.md)驗證。

優先修正來源的依賴或責任歸屬。規則本身需要調整時，用既有驗收入口及 `node --test tests/architecture/source-ast.test.mjs` 核對語法正反例，再重跑受影響的架構測試。

[架構驗收入口](../../tests/architecture/architecture.ts) · [Vite 版本](vite.md) · [Vite 8.4.1 匯出](https://github.com/vitejs/vite/blob/v8.4.1/packages/vite/src/node/index.ts)
