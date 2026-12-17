# Oxlint

`pnpm lint` 先編譯 i18n 型別，再以 `oxlint --type-aware --deny-warnings .` 掃描全庫。[根目錄設定](../../../oxlint.config.ts) 載入 `@tanstack/oxlint-config`，由 Oxlint 呼叫 `oxlint-tsgolint`，共用 [TypeScript 設定](../../../tsconfig.json)。以同一提交的 `package.json`、鎖檔及 `pnpm exec oxlint --print-config vite.config.ts` 核對有效規則。另查 `lint` 命令的掃描範圍與退出條件。

### 設定變更驗收

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Old["保存變更前的有效規則"] --> New["比對合併後的設定"]
    New --> Rule{"規則遺失或降級？"}
    Rule -->|是| Fix["追查 preset 與覆寫順序"]
    Fix --> New
    Rule -->|否| Check["驗證型別診斷及警告退出碼"]
    Check --> Reproduce["以乾淨安裝確認可重現"]
```

保留 `oxc` 外掛與 `correctness` 類別。用 `typeAware: true` 與 `--deny-warnings` 驗證實際診斷。以同一提交的鎖檔獨立重現，排除 Box 共用工具的影響。

### 處理診斷

1. 從診斷的規則 ID、來源位置及重現輸入釐清原因。局部重現用 `pnpm exec oxlint path/to/file.ts`，需要查規則時用 `pnpm exec oxlint --rules` 或該版本的官方說明。
2. 優先修正造成診斷的寫法。採用 CLI 自動修正時限定檔案並檢閱 diff，尤其是會改變行為的修正選項。
3. 重跑局部掃描及 `pnpm lint`。格式差異由 [Oxfmt](oxfmt.md) 驗收，跨模組型別由 [TypeScript](typescript.md) 驗收，Context 邊界由 [AST](../verification/ast.md) 驗收。

[Lint 指令](../../../package.json) · [版本鎖定](../../../pnpm-lock.yaml) · [Oxlint CLI 參考](https://oxc.rs/docs/guide/usage/linter/cli)
