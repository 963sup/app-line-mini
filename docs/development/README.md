# 開發指南索引

## 任務路由矩陣

依待解問題選最短的證據路徑。局部改動通常可從入口、鎖定版本與定向測試得到答案；跨域、高風險或涉及外部平台時，再取足以判定的上游或執行證據。下表是任務觸發索引，不是固定工具順序或全量閱讀清單；已有足夠可靠證據時不重複取證，仍須遵守專案特有的技術與品質約束。

| 任務 | 指南 | 使用條件 |
| --- | --- | --- |
| Codex 任務探索、延續、診斷與工作環境改善 | [Codex 開發指南](codex.md) | 複雜任務、跨工作階段或重複遇到阻礙時按需查閱 |
| 查找、提出或更新決策 | [編號決策索引](../decisions/README.md) | 先比對既有問題，依目前裁決狀態選擇目錄 |
| 新功能、跨層設計、技術選擇與重構 | [基礎模型與技術棧](foundational-models.md) | 依根層及 src 指引推導適用語意、責任與原生實作；按需選讀，不新增固定流程 |
| 新增業務能力、決定或變更 Context 邊界、跨域協作 | [原始碼決策](../../src/AGENTS.md) · [Domain Map](../../src/contexts/domain-map.md) | 先查地圖確認現行所有者。候選設計須符合實施啟動條件 |
| 驗收既有業務操作 | [領域文件閱讀索引](../../src/contexts/README.md#領域文件閱讀索引) | 從來源 Context 的章程、操作契約與對應驗收案例開始 |
| TanStack Router、Start、Query、DB、Form 等實作 | [TanStack / Intent](tanstack.md#intent) | 不熟悉接線或版本差異時用 Intent 找相符技能；查上游實作用 tanstack-source 或鎖定版本原始碼 |
| Firebase／Google Cloud 實作 | [Firebase](firebase.md) · [Skills](skills.md) | 需領域流程時選官方技能；本地以 SDK／Emulator 驗證，遠端狀態以獲授權的 MCP 或 CLI 查實 |
| UI 組裝、新增或替換原語 | [shadcn](shadcn.md) | 既有原語查本地 registry；新增／替換時用 MCP 或官方 CLI 核對來源及預覽變更 |
| HTTP／RPC 新增或擴充 | [Operations](operations.md) | 依現有 Operation Scaffold 與正式入口 |
| LINE Webhook／LIFF／群組 | [LINE](line.md) · [LIFF Mock](liff-mock.md) · [群組整合](line-group-integration.md) | 依實際協定、SDK 及隔離模擬 |
| 全庫架構、跨域依賴、呼叫鏈 | [Graphify](graphify.md) · [AST](ast.md) | 路徑未知或橫跨多個所有者時用 Graphify 定位；靜態邊及消費者以 AST、LSP 或原始碼核對 |
| Playground 能力與示範資源 | [產品 Playground](playground.md) | 核對可操作入口、資料作用域與隔離初始化 |
| 大範圍來源封裝 | [Repomix](repomix.md) | 在有實際上下文需求時使用 |
| 語法、型別與引用 | [ast-grep](ast-grep.md) · [TypeScript LSP](typescript-native-lsp.md) | 選適用工具，必要時 typecheck |
| 第三方 API 查證 | [Context7](context7.md) | 查相符版本，核對本地型別／官方來源 |
| Codex／OpenAI 配置與 API | [OpenAI Docs](openai-docs.md) · [Skills](skills.md) | API 或配置語意以官方文件或其文件 MCP 查證 |
| 瀏覽器／驗收 | [Playwright](playwright.md) · [pnpm](pnpm.md#驗收入口) | 依變更選最小充分驗收 |
| 遠端 GitHub、Issue、PR、CI | [GitHub](github.md) | 用 GitHub MCP 或已授權原生 CLI |

## 指南索引

- 確認現行邊界與構件位置時查[架構矩陣](architecture.md)及[構件放置](context-structure.md)。評估遷移條件時查 [V2 目標架構](architecture-change-v2.md)。
- 核對執行環境與型別設定時查 [pnpm／Node](pnpm.md) 及 [TypeScript](typescript.md)。調整靜態規則或格式時查 [Oxlint](oxlint.md) 或 [Prettier](prettierrc.md)。
- 調整前端建置時查 [Vite](vite.md)，調整伺服器建置時查 [Nitro](nitro.md)。

群組媒體、候選、人工把關及問答見 [LINE Conversation 操作](line-conversation.md)。功能歸屬、取捨與外部驗收狀態見 [GroupScribe 能力提取清單](../design/groupscribe-capability-extraction.md)。
