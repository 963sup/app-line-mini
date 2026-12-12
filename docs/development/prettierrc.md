# Prettier

鎖定版 Prettier 統一格式。根目錄 `.prettierrc.json` 定義選項，`.prettierignore` 提供專案排除項，CLI 亦預設讀取執行目錄的 `.gitignore`。換行依 `printWidth` 及語法決定。查規則或執行差異時，以同版 CLI、同一執行目錄與同一份設定重現。

```sh
pnpm exec prettier --check docs/development
```

- 確認單檔選用的設定可執行 `pnpm exec prettier --find-config-path path/to/file.ts`。需要修正時對指定檔案使用 `--write`，再以 `--check` 驗收。
- 程式與樣式變更提交前必須執行 `pnpm format:write` 自動修復，再執行 `pnpm format:check`。兩者共用 [Git 選檔腳本](../../scripts/check/format.sh)，以相同基準選取檔案；不自動暫存或提交。PR 已提交的差異以 `VERIFY_FORMAT_BASE` 指定共同祖先；CI 使用 PR base SHA，手動完整回歸以空 Git tree 為基準。
- `pnpm format:write` 與 `pnpm format:check` 依 Git 基準（預設 `HEAD`，可用 `VERIFY_FORMAT_BASE` 指定）選取變更和未忽略的新檔，依副檔名選取程式與樣式檔。路由生成檔、鎖檔及 shadcn registry 原始碼的排除項統一由 [.prettierignore](../../.prettierignore) 維護。Markdown 文件使用上方的原生 CLI 指令。
- `--check` 的成功代表檔案符合格式。語意與架構診斷分別由 [Oxlint](oxlint.md)、[TypeScript](typescript.md) 與 [AST](ast.md) 提供。

[格式設定](../../.prettierrc.json) · [忽略清單](../../.prettierignore) · [專案檢查的範圍](../../package.json) · [Prettier CLI 與退出碼](https://prettier.io/docs/cli)
