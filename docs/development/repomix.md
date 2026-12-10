# Repomix

用於整批閱讀有共同問題的來源、契約、測試和設定。Codex 的 MCP 與以下 CLI 範例使用相同的固定版本。分析少數檔案時直接按路徑讀取，需要查依賴可先用 [Graphify](graphify.md) 定出候選範圍。

```sh
npx --yes repomix@1.19.0 --style xml --stdout \
  --include 'src/contexts/repository/contracts/**,src/contexts/repository/CONTEXT.md'
```

1. 以 `--include` 或 MCP 對應欄位限制到能回答問題的來源，並保留 Git ignore、預設排除和敏感資料掃描。必要時加 `--ignore`。查看實際收錄的路徑、大小與安全掃描結果，排除憑證、個人資料、產物及快取後才共用。
2. 一次性查閱可用 `--stdout`。需保存時以 `--output` 指向 Git 忽略的 `.data/` 子目錄，先建立該目錄。封裝 MCP 輸出也需核對保存位置與收錄範圍。
3. 從封裝路徑回查當前工作樹的原始碼與 Git diff。CLI 會讀取本機選定的目錄，封裝只代表執行當下的檔案內容。確認其中涵蓋必要的契約、實作及驗收證據，再用 [LSP](typescript-native-lsp.md) 和測試驗證型別與動態行為。

[MCP 設定](../../.codex/config.toml) · [Repomix 1.19.0](https://github.com/yamadashy/repomix/tree/v1.19.0) · [CLI 選項](https://repomix.com/guide/command-line-options)
