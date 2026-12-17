# Oxfmt

- **MUST** Format and check code/style changes before commit using the same PR diff baseline.
- **MUST NOT** Change business intent or overwrite other tasks through formatting.

[根目錄設定](../../../oxfmt.config.ts) 沿用 TanStack 的格式規則，行寬為 100，保留 import 順序。CLI 與 Operation 腳手架共用設定。路由生成檔、shadcn 元件、hooks、lib 與鎖檔不參與格式化。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Change{"要檢查哪些檔案？"}
    Change -->|提交前的程式與樣式差異| Base["固定 VERIFY_FORMAT_BASE"]
    Base --> Write["pnpm format:write"]
    Write --> Check["同一基準執行 pnpm format:check"]
    Change -->|單檔或 Markdown| File["pnpm exec oxfmt --check 指定路徑"]
    File -->|確認需要寫入| Review["限定檔案使用 --write 並檢閱差異"]
    Review --> File
```

[選檔腳本](../../../scripts/check/format.sh) 只處理相對於 `VERIFY_FORMAT_BASE`（預設 `HEAD`）變更的程式與樣式檔，以及 Git 未忽略的新檔。CI 以 PR 基準或推送前的提交檢查差異。

靜態規則見 [Oxlint](oxlint.md)。
