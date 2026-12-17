# TypeScript

以專案鎖定的 TypeScript 7 原生編譯器檢查型別。`pnpm typecheck` 使用 `tsc` 讀取根目錄 `tsconfig.json` 的 `noEmit` 設定，直接納入 src、tests、mocks、scripts 內的 TypeScript 與 TSX，以及 Vite 和 Playwright 根設定。執行期產物由 Vite 建置。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Issue{"哪個入口找不到模組？"}
    Issue -->|tsc| Compiler["pnpm exec tsc --noEmit --traceResolution"]
    Issue -->|Vite| Build["查 resolve.tsconfigPaths 和外掛"]
    Issue -->|Node 直接執行| Node["以原命令核對副檔名與解析條件"]
    Compiler -->|核對失敗匯入與套件條件| Alias["核對 tsconfig 的 paths"]
    Build --> Alias
    Alias --> Check["重驗型別與受影響的執行入口"]
    Node --> Check
```

型別檢查使用原生 `incremental`，將 `.tsbuildinfo` 保存於本工作樹的 `.data/dev/typecheck.tsbuildinfo`。編譯器依輸入及依賴變化重新檢查；不縮減 `include` 範圍，也不將快取視為獨立驗收證據。需要排除增量狀態時，先確認沒有同一工作樹的型別檢查正在執行，再用 `pnpm exec tsc --incremental false` 進行完整型別檢查。

1. 先以 `pnpm exec tsc --version` 核對安裝版。用 `pnpm exec tsc --showConfig` 或 `--listFilesOnly` 查有效設定與納入檔案。
2. 型別錯誤從宣告、實際值與呼叫端追查。觀察符號用 [LSP](../tooling/typescript-native-lsp.md)。
3. 本庫採 `moduleResolution: "Bundler"`。`@/` 的型別解析由 `paths` 提供，Vite 由 `resolve.tsconfigPaths` 讀取。Node 直接執行 TypeScript 時，Node 的型別移除和模組解析獨立於 `tsconfig.json`，應用實際 Node 命令驗證入口。React JSX、嚴格模式及檔案範圍以設定檔為準。[Node 26 的 TypeScript 支援](https://nodejs.org/dist/latest-v26.x/docs/api/typescript.html)
4. 修改公開型別或匯入邊界後，驗收 `pnpm typecheck` 與受影響消費者。跨 Context 依賴加跑 [AST 架構檢查](../verification/ast.md)，瀏覽器與伺服器分界加驗 [Bundle](../stack/vite.md)。

[TypeScript 設定](../../../tsconfig.json) · [版本鎖定](../../../pnpm-lock.yaml) · [TypeScript 7 發布說明](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TSConfig 參考](https://www.typescriptlang.org/tsconfig/)

## 註釋與風格規範

本節適用全庫自行維護的 TypeScript／JavaScript（含測試、腳本及設定），不要求改寫第三方或生成檔案。根層註釋義務同樣適用其他語言。

- [Google Code Review](https://google.github.io/eng-practices/review/reviewer/looking-for.html)：審查設計、功能、複雜度、測試、命名、註釋及一致性。實作註釋解釋非自明的原因、限制或演算法；API 文件描述用途與使用行為。改動時同步修正失效註釋。
- [TSDoc](https://tsdoc.org/)：TypeScript 公開 API 使用 `/** ... */` 文件註釋，先寫摘要，按語意使用 `@param`、`@returns`、`@throws`、`@remarks`、`@example` 等標記；不重複型別系統已表達的資訊，不憑空宣告例外或保證。
- [Google TS/JS Style Guide](https://google.github.io/styleguide/tsguide.html)：遵循適用的命名、型別安全、模組、註釋與可讀性要求。專案已鎖定的 Oxfmt、Oxlint、TypeScript 設定及架構裁決優先處理與外部指南的明確衝突；外部指南不自行擴大權限或改變已發布契約。註釋以清楚且符合既有文件語言慣例為準。

提交前審查必要註釋是否存在、語意是否與實作及契約一致、TSDoc 語法是否適用。涉及型別或生成契約時執行對應檢查。不得以新增無意義註釋或大量無關格式變更代替品質改善。
