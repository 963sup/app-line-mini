# Context7

查證第三方 API、CLI 選項、設定和版本差異時，使用專案設定的 `context7` MCP。這是遠端服務，專案設定保存端點，工具名稱和欄位以服務當前的 `tools/list` 為準。搜尋詞使用套件名、版本和公開 API，保留專案程式碼、憑證和使用者資料在本地。

1. 用 [pnpm 的版本核對流程](pnpm.md#版本與安裝)確認實際套件。相同品牌的子套件、CLI、伺服器和 SDK 可以有不同版本。
2. 呼叫 `resolve-library-id`，以 `libraryName` 和 `query` 選出官方儲存庫或官方文件索引。以該 ID 作為 `libraryId` 呼叫 `query-docs`，將鎖定版本與所需範例語言寫入查詢文字。當次工具 schema 有提供對應欄位時，依其定義傳入。每次聚焦一個 API、選項或兩個 API 的交互問題。
3. 檢查回傳來源、標籤及版本提示。未收錄、回傳相近版本或額度用盡時，改查官方發布標籤、發布套件附帶的原始碼與型別，以及專案安裝版本的 `--help`。平台協定依官方 API 參考，遠端服務能力依實際工具清單與設定。只引用與待驗證介面相符的來源。
4. 比對實際入口、匯入和組態，重跑能驗證該假設的最小指令或測試。記錄所用版本、來源和可重現的證據。來源仍有缺口時，標明該能力待驗證。

Context7 回答上游介面問題。專案架構責任回到 [AGENTS.md](../../AGENTS.md)，TanStack 的套件技能依 [Intent](tanstack.md#intent) 載入，Codex 與 OpenAI 平台介面另查 [OpenAI 官方文件 MCP](openai-docs.md)。

[MCP 設定](../../.codex/config.toml) · [Context7 官方儲存庫](https://github.com/upstash/context7)
