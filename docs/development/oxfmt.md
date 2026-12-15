# Oxfmt

[根目錄設定](../../oxfmt.config.ts) 沿用 TanStack 的格式規則，行寬為 100，保留 import 順序。CLI 與 Operation 腳手架共用設定。路由生成檔、shadcn 元件、hooks、lib 與鎖檔不參與格式化。

提交前先執行 `pnpm format:write`，再用相同基準執行 `pnpm format:check`。[選檔腳本](../../scripts/check/format.sh) 只處理相對於 `VERIFY_FORMAT_BASE`（預設 `HEAD`）變更的程式與樣式檔，以及 Git 未忽略的新檔。CI 以 PR 基準或推送前的提交檢查差異。

單檔或 Markdown 可用 `pnpm exec oxfmt --check <path>` 檢查，指定 `--write` 才會寫入。靜態規則見 [Oxlint](oxlint.md)。
