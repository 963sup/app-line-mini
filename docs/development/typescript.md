# TypeScript

以專案鎖定的 TypeScript 7 原生編譯器檢查型別。`pnpm typecheck` 使用 `tsc` 讀取根目錄 `tsconfig.json` 的 `noEmit` 設定，直接納入 src、tests、mocks、scripts 內的 TypeScript 與 TSX，以及 Vite 和 Playwright 根設定。執行期產物由 [Vite](vite.md) 建置。

1. 先以 `pnpm exec tsc --version` 核對安裝版。用 `pnpm exec tsc --showConfig` 或 `--listFilesOnly` 查有效設定與納入檔案。
2. 型別錯誤從宣告、實際值與呼叫端追查。觀察符號用 [LSP](typescript-native-lsp.md)。模組解析不符時，用 `pnpm exec tsc --noEmit --traceResolution` 查失敗的匯入與選取的套件條件。
3. 本庫採 `moduleResolution: "Bundler"`。`@/` 的型別解析由 `paths` 提供，Vite 由 `resolve.tsconfigPaths` 讀取。Node 直接執行 TypeScript 時，Node 的型別移除和模組解析獨立於 `tsconfig.json`，應用實際 Node 命令驗證入口。React JSX、嚴格模式及檔案範圍以設定檔為準。[Node 24 的 TypeScript 支援](https://nodejs.org/dist/latest-v24.x/docs/api/typescript.html)
4. 修改公開型別或匯入邊界後，驗收 `pnpm typecheck` 與受影響消費者。跨 Context 依賴加跑 [AST 架構檢查](ast.md)，瀏覽器與伺服器分界加驗 [Bundle](vite.md)。

[TypeScript 設定](../../tsconfig.json) · [版本鎖定](../../pnpm-lock.yaml) · [TypeScript 7 發布說明](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TSConfig 參考](https://www.typescriptlang.org/tsconfig/)
