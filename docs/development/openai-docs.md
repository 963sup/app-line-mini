# OpenAI 官方文件 MCP

開發或審查 OpenAI 整合時，可直接查官方文件，或用專案設定的 `openai-docs` MCP 搜尋。文件工具以服務當前的 `tools/list` 為準。文件端點的查詢無須應用程式 API 金鑰。

## 操作規格

1. 以 `search_openai_docs` 的 `query` 搜尋具體能力，例如 Responses API 圖片輸入，然後以 `fetch_openai_doc` 的 `url` 讀取相關文件。
2. 需要核對 HTTP 方法及路徑時，可查 `list_api_endpoints`。需要 OpenAPI 規格時，把對應操作的文件網址交給 `get_openapi_spec` 的 `url`。
3. 文件調整與實作查核以伺服器呼叫的 `POST /v1/responses` 和實際選用的 `OPENAI_VISION_MODEL` 為準。確認模型支援用例送出的圖像或 PDF 輸入、請求的輸出格式與伺服器使用的回應欄位。以隔離輸入驗證請求和解析，實際模型能力與服務權限由目標環境的結果確認。[呼叫端](../../src/infrastructure/integrations/openai/recognition/recognition.server.ts)

應用程式呼叫 OpenAI API 時，由伺服器環境提供 `OPENAI_API_KEY`。文件查詢與應用程式執行各自使用其服務端點。

[MCP 設定](../../.codex/config.toml) · [OpenAI 文件 MCP](https://developers.openai.com/resources/docs-mcp) · [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)

## Codex 設定與 Cloud

調整專案設定時，查官方配置參考，再以官方 schema 核對鍵的層級、型別、範圍及預設值。從本機 CLI 解析設定可驗證語法，Cloud 執行效果須在對應任務中觀察。[專案設定](../../.codex/config.toml) · [配置參考](https://developers.openai.com/codex/config-reference/) · [設定 schema](https://developers.openai.com/codex/config-schema.json)

桌面、Web 或手機啟動的 Cloud 任務查新版環境指南；Code Review、Linear 或 GitHub 整合使用 Legacy 環境時，查該環境的指南。診斷網路、快取或憑證時先確認任務使用的環境。[Cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments) · [Cloud Legacy](https://developers.openai.com/codex/cloud/environments/)

## Codex 的目錄指引

Codex 建立工作階段時，從專案根目錄走到啟動時的工作目錄。每層依 `AGENTS.override.md`、`AGENTS.md`、設定的備援檔名順序選第一份存在的檔案。專案檔案選定後才略過空白內容，因此空白 override 也會遮蔽同層 AGENTS.md。[Codex 專案載入實作](https://github.com/openai/codex/blob/3ce49efb2151da65cd03d45b6ba46441b7edcfcd/codex-rs/core/src/agents_md.rs)較深目錄的規則優先，專案指引預設合計上限為 32 KiB，由 `project_doc_max_bytes` 控制。從根目錄啟動後編輯子目錄時，應另行讀取目標路徑上的指引。跨目錄契約以明確連結定位。

[OpenAI 官方 AGENTS.md 指南](https://developers.openai.com/codex/guides/agents-md/)

本庫未設定額外備援檔名或覆寫容量。專案驗收採檔案原始 UTF-8 位元組數，每層間另留兩個 LF 位元組。使用者層指引與執行環境配置需在該環境另行核對。

[Skills](https://developers.openai.com/codex/skills/) 先提供名稱、描述及位置，任務匹配時才載入內容。[Rules](https://developers.openai.com/codex/rules/) 管理命令執行權限。設定與 MCP 分工見[專案設定](../../.codex/README.md)。Astra 的建議著重實際目標、範圍與完成條件，保留模型選擇實作與驗收路徑的空間。[GPT-6 Astra 開發指南](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra) · [OpenAI 指令與技能設計建議](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)
