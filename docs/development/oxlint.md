# Oxlint

`pnpm lint` 執行鎖定版 Oxlint。本庫的掃描目錄、檔案及旗標以 `package.json` 的 `lint` 腳本為準。它適合找靜態規則能判斷的程式缺陷及可疑寫法。本庫腳本採預設規則、未開啟 `--type-aware`，驗收時須同時讀取規則嚴重度、涵蓋範圍與退出碼。

1. 從診斷的規則 ID、來源位置及重現輸入釐清原因。局部重現用 `pnpm exec oxlint path/to/file.ts`，需要查規則時用 `pnpm exec oxlint --rules` 或該版本的官方說明。
2. 優先修正造成診斷的寫法。採用 CLI 自動修正時限定檔案並檢閱 diff，尤其是會改變行為的修正選項。
3. 重跑局部掃描及 `pnpm lint`。格式差異由 [Prettier](prettierrc.md) 驗收，跨模組型別由 [TypeScript](typescript.md) 驗收，Context 邊界由 [AST](ast.md) 驗收。

[Lint 指令](../../package.json) · [版本鎖定](../../pnpm-lock.yaml) · [Oxlint CLI 參考](https://oxc.rs/docs/guide/usage/linter/cli)
