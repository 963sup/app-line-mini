# ast-grep

用已安裝的 `@ast-grep/cli` 比對原始碼結構。適合搜尋函式呼叫、特定匯入或 JSX 形狀，以及預覽有共同語法模式的修改。比對依據是 Tree-sitter 語法樹。同名函式、匯入別名和轉接函式的實際來源要另行解析。

```sh
pnpm exec ast-grep run --lang typescript -p 'createServerFn($$$ARGS)' src/contexts
```

- **查語法**：先用已知正例驗證模式，再擴大目錄。單引號保留 `$NAME` 與 `$$$ARGS`；TSX 改用 `--lang tsx`，解析疑問用 `--debug-query=pattern`。已有 YAML 規則時執行 `pnpm exec ast-grep scan --rule path/to/rule.yml src`。
- **判讀結果**：核對正反例、語言、目錄與忽略範圍。腳本需區分零命中與執行錯誤。符號及消費者由 [LSP](typescript-native-lsp.md) 查證，全庫約束見 [AST 驗收](ast.md)。批次修改前檢查候選與例外，修改後核對完整 diff。
- **診斷安裝**：以 `pnpm exec ast-grep --version` 核對二進位與版本。遇到 postinstall 提示時，依 [pnpm 安裝政策](pnpm.md) 檢查。

[模式語法](https://ast-grep.github.io/guide/pattern-syntax.html) · [CLI 選項](https://ast-grep.github.io/reference/cli/run.html) · [版本與安裝政策](../../pnpm-lock.yaml)
