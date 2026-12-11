# AST 架構檢查

`pnpm check:architecture` 先執行 `node tests/architecture/architecture.ts`，通過後再執行 `pnpm check:contracts`。依首個失敗階段選用對應命令重現。`--view` 是前者的架構視圖選項。[命令定義](../../package.json)

架構檢查以鎖定版 Vite 匯出的 `parseSync` 分析目前工作樹。適合反覆驗證穩定、可由語法辨識的不變量，例如 Context 公開入口、模組依賴方向與循環、組裝邊界和可辨識的 Firestore 存取。檢查的掃描範圍、模組解析及語法辨識能力由驗收程式定義。

既有窄範圍例外包含 Workspace Shell 的 `QueryClient`／`QueryClientProvider` 匯入、Rich Menu `grid.ts` 的 Bot SDK 型別，以及 LIFF 初始化、Mini App 驗證與 Session 的 Firebase 本機模式動態 Mock。頁面路由到具名 RPC 的匯入由 AST 驗證路徑，Loader 是否只讀仍須沿呼叫端核對。Workflow 即使經合法 Feature 入口取得能力，也須核對局部查詢與異動是否由 Feature 持有。[檢查實作](../../tests/architecture/architecture.ts)

## 從診斷追到來源

- 從失敗訊息的來源檔與位置檢查匯入、再匯出、呼叫與接線。沿正式入口追到用例或 Adapter，依[根層指引](architecture.md)確認所有權與應允許的依賴。
- 命名檢查涵蓋 Context Command、Query、輸入模組與內部 Composition 的值匯出。以來源 Context 的[命名規則](../../src/contexts/README.md#命名規範)核對業務詞根。
- 用 `node tests/architecture/architecture.ts --view` 取得有向架構 JSON，輸出前仍會執行檢查。依賴邊由使用端到解析出的模組，集合所有權源自各 Context 的 `firestore-collections.json`。可辨識的呼叫和行號用於回查證據。[圖譜比對流程](graphify.md#有向業務架構視圖)
- 單次查找語法形狀使用 [ast-grep](ast-grep.md)。需要確認接收者型別或匯入解析時用 [LSP](typescript-native-lsp.md)。執行期分派、授權、交易及併發從用例與[隔離測試](firebase.md)驗證。

優先修正來源的依賴或責任歸屬。規則本身需要調整時，用既有驗收入口及 `node --test tests/architecture/source-ast.test.mjs` 核對語法正反例，再重跑受影響的架構測試。

[架構驗收入口](../../tests/architecture/architecture.ts) · [Vite 版本](vite.md) · [Vite 8.4.1 匯出](https://github.com/vitejs/vite/blob/v8.4.1/packages/vite/src/node/index.ts)
