# OpenAI 官方文件 MCP

開發或審查 OpenAI 整合時，可直接查官方文件，或用專案設定的 `openai-docs` MCP 搜尋。文件工具以服務當前的 `tools/list` 為準。文件端點的查詢無須應用程式 API 金鑰。

## 操作規格

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Need{"要核對什麼？"}
    Need -->|能力與範例| Search["search_openai_docs"]
    Search --> Fetch["fetch_openai_doc"]
    Need -->|HTTP 方法與路徑| List["list_api_endpoints"]
    List --> Spec["get_openapi_spec"]
    Fetch --> Compare["比對伺服器請求與回應解析"]
    Spec --> Compare
    Compare --> Test["以隔離輸入驗證"]
```

文件查詢以 `query` 描述能力，例如 Responses API 圖片輸入。取回文件與 OpenAPI 規格時傳入對應文件的 `url`。

文件調整與實作查核以伺服器呼叫的 `POST /v1/responses` 和實際選用的 `OPENAI_VISION_MODEL` 為準。確認模型支援用例送出的圖像或 PDF 輸入、請求的輸出格式與伺服器使用的回應欄位。以隔離輸入驗證請求和解析，實際模型能力與服務權限由目標環境的結果確認。[呼叫端](../../../src/infrastructure/integrations/openai/recognition/recognition.server.ts)

應用程式呼叫 OpenAI API 時，由伺服器環境提供 `OPENAI_API_KEY`。文件查詢與應用程式執行各自使用其服務端點。

[MCP 設定](../../../.codex/config.toml) · [OpenAI 文件 MCP](https://developers.openai.com/resources/docs-mcp) · [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)

## Codex 設定與 Cloud

調整專案設定時，查官方配置參考，再以官方 schema 核對鍵的層級、型別、範圍及預設值。從本機 CLI 解析設定可驗證語法，Cloud 執行效果須在對應任務中觀察。[配置參考](https://developers.openai.com/codex/config-reference/) · [設定 schema](https://developers.openai.com/codex/config-schema.json)

桌面、Web 或手機啟動的 Cloud 任務查新版環境指南；Code Review、Linear 或 GitHub 整合使用 Legacy 環境時，查該環境的指南。診斷網路、快取或憑證時先確認任務使用的環境。[Cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments) · [Cloud Legacy](https://developers.openai.com/codex/cloud/environments/)

## Codex 的目錄指引

- **查規則是否生效**：從專案根目錄到啟動目錄，每層取第一份存在的 `AGENTS.override.md`、`AGENTS.md` 或設定的備援檔。空白 override 仍會遮蔽同層規則，較深目錄優先。從根目錄編輯子目錄時，另讀目標路徑的局部指引。跨目錄契約以明確連結定位。[官方指南](https://developers.openai.com/codex/guides/agents-md/) · [載入實作](https://github.com/openai/codex/blob/3ce49efb2151da65cd03d45b6ba46441b7edcfcd/codex-rs/core/src/agents_md.rs)
- **查容量**：本庫沿用 `project_doc_max_bytes` 預設 32 KiB，未增設備援檔名。指令鏈驗收計算原始 UTF-8 位元組，每層間另留兩個 LF。使用者層與執行環境配置另行核對。
- **設計任務**：說明目標、範圍與完成條件。任務專屬流程見[技能指南](../workflow/codex.md#外部文件技能與來源封裝)，命令執行權限見 [Rules](https://developers.openai.com/codex/rules/)，MCP 分工見[專案設定](../../../.codex/README.md)。[GPT-6 Astra 開發指南](https://developers.openai.com/api/docs/guides/latest-model?model=gpt-6-astra) · [指令與技能設計建議](https://developers.openai.com/blog/rethinking-skills-and-prompts-for-gpt-6-astra)
