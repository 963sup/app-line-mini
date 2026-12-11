# Context7

查第三方 API、CLI 選項或版本差異時，先從[實際匯入端確認版本](pnpm.md#版本與安裝)。遠端查詢只提供公開的套件名、版本與 API；程式碼、憑證及使用者資料留在本地。

1. 依服務當前的 `tools/list`，以 `libraryName`、`query` 呼叫 `resolve-library-id` 選取官方來源，再將 `libraryId` 傳給 `query-docs`。查詢寫明版本、範例語言及待解問題。
2. 核對來源與版本標籤。遇到版本不符、未收錄或額度用盡時，查官方發布標籤、安裝套件的型別、原始碼或 CLI 的 `--help`。平台協定查官方 API 參考，遠端服務能力核對實際工具清單。
3. 對照本地入口、匯入及設定，執行能驗證假設的命令或測試，記錄版本、來源與尚待查證的能力。

專案架構依[根層指引](../../AGENTS.md)，TanStack 套件技能見 [Intent](tanstack.md#intent)，OpenAI 平台介面查[官方文件 MCP](openai-docs.md)。

[MCP 設定](../../.codex/config.toml) · [Context7 官方儲存庫](https://github.com/upstash/context7)
