# ast-grep

用已安裝的 `@ast-grep/cli` 比對原始碼結構。適合搜尋函式呼叫、特定匯入或 JSX 形狀，以及預覽有共同語法模式的修改。比對依據是 Tree-sitter 語法樹。同名函式、匯入別名和轉接函式的實際來源要另行解析。

```sh
pnpm exec ast-grep run --lang typescript -p 'createServerFn($$$ARGS)' src/contexts
```

1. 先用一個已知應命中的入口驗證模式，再擴大到受影響目錄。使用單引號保留 `$NAME` 與 `$$$ARGS`，TSX 範圍另用 `--lang tsx` 查詢。解析有疑問時，用 `--debug-query=pattern` 檢查模式。
2. 已有 YAML 規則時，可執行 `pnpm exec ast-grep scan --rule path/to/rule.yml src`。結構式修改先檢查候選位置和例外，再檢閱完整 diff。
3. 命中後從實際呼叫點用 [LSP](typescript-native-lsp.md) 確認符號與消費者。若要證明全庫架構約束，使用[既有 AST 驗收](ast.md)。

驗收時以已知正例、反例及涵蓋的目錄說明搜尋結果。只有預期命中全數核對過，才據以判斷修改範圍。執行時若出現 postinstall 提示，先確認本地二進位能否解析，安裝政策由 [pnpm 設定](pnpm.md) 管理。

以 `pnpm exec ast-grep --version` 核對安裝版。腳本使用退出碼時，先區分沒有命中與指令執行錯誤，再核對預期應由語言、目錄或忽略規則涵蓋的檔案。

[模式語法](https://ast-grep.github.io/guide/pattern-syntax.html) · [CLI 選項](https://ast-grep.github.io/reference/cli/run.html) · [版本與安裝政策](../../pnpm-lock.yaml)
