# 開發指南索引

## 任務路由矩陣

只對實際影響的技術選讀指南；MUST 依根層規則使用與任務匹配的技能或工具。修正文案、純樣式等不涉及技術契約的修改，不觸發無關技能或遠端查證。工具無法使用時記錄原因與官方／本地替代證據，不虛報呼叫結果。

| 任務 | 指南 | 使用條件 |
| --- | --- | --- |
| 新功能、跨層設計、技術選擇與重構 | [基礎模型與技術棧](foundational-models.md) | 依根層及 src 指引推導適用語意、責任與原生實作；按需選讀，不新增固定流程 |
| TanStack Router、Start、Query、DB、Form 等實作 | [TanStack / Intent](tanstack.md#intent) | MUST 查清冊、載入相符技能；有上游 API／版本疑問時 MUST 用 tanstack-source MCP |
| Firebase／Google Cloud 實作 | [Firebase](firebase.md) · [Skills](skills.md) | MUST 選用適用官方技能；專案、Rules、索引、部署查證 MUST 用 Firebase MCP；其他 Google MCP 依權限按需啟用 |
| UI 組裝、新增或替換原語 | [shadcn](shadcn.md) | MUST 實際組裝本地適用 registry；新增／替換 MUST 查 shadcn MCP，必要時原生 CLI |
| HTTP／RPC 新增或擴充 | [Operations](operations.md) | 依現有 Operation Scaffold 與正式入口 |
| LINE Webhook／LIFF／群組 | [LINE](line.md) · [LIFF Mock](liff-mock.md) · [群組整合](line-group-integration.md) | 依實際協定、SDK 及隔離模擬 |
| 全庫架構、跨域依賴、呼叫鏈 | [Graphify](graphify.md) · [AST](ast.md) | MUST 更新並查圖譜，以來源核對；不可用則以 AST／LSP 替代 |
| 大範圍來源封裝 | [Repomix](repomix.md) | SHOULD 在有實際上下文需求時使用 |
| 語法、型別與引用 | [ast-grep](ast-grep.md) · [TypeScript LSP](typescript-native-lsp.md) | SHOULD 選適用工具，必要時 typecheck |
| 第三方 API 查證 | [Context7](context7.md) | SHOULD 查相符版本，核對本地型別／官方來源 |
| Codex／OpenAI 配置與 API | [OpenAI Docs](openai-docs.md) · [Skills](skills.md) | MUST 用 openai-docs MCP 查證相關設定；不可用時官方文件 |
| 瀏覽器／驗收 | [Playwright](playwright.md) · [pnpm](pnpm.md#驗收入口) | 依變更選最小充分驗收 |
| 遠端 GitHub、Issue、PR、CI | [GitHub](github.md) | SHOULD 用 GitHub MCP 或已授權原生 CLI |

## 指南索引

- 專案認知與開發決策依[基礎模型與技術棧](foundational-models.md)，技術細節回到各主題指南與實際版本。
- 架構與歸屬依[架構矩陣](architecture.md)（我們正在前往 [V2 目標架構](architecture-change-v2.md)）、[構件放置](context-structure.md)及 [Operation 開發](operations.md)。
- 工具與上游 API 依 [Skills](skills.md)、[Context7](context7.md)及 [OpenAI／Codex 官方文件](openai-docs.md)。
- 全庫上下文與依賴依 [Graphify](graphify.md)、[Repomix](repomix.md)、[AST 架構檢查](ast.md)、[ast-grep](ast-grep.md)及 [TypeScript LSP](typescript-native-lsp.md)。
- 版本、型別、靜態規則及格式依 [pnpm／Node](pnpm.md)、[TypeScript](typescript.md)、[Oxlint](oxlint.md)及 [Prettier](prettierrc.md)。
- 路由、資料互動、UI 與建置依 [TanStack／Intent](tanstack.md)、[shadcn](shadcn.md)、[Vite](vite.md)及 [Nitro](nitro.md)。
- 身分、資料、Webhook、訊息與選單依 [Firebase](firebase.md)、[LINE](line.md)及 [LIFF Mock](liff-mock.md)。
- 瀏覽器驗收、遠端提交、CI 與發布追查依 [Playwright](playwright.md)及 [GitHub](github.md)。

群組媒體、候選、人工把關及問答見 [LINE Conversation 操作](line-conversation.md)。功能歸屬、取捨與外部驗收狀態見 [GroupScribe 能力提取清單](../design/groupscribe-capability-extraction.md)。
