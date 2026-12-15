# 開發指南索引

## 任務路由矩陣

開工先查下表與目標範圍的規範。變更工具、驗收入口或責任邊界時，先更新對應指南，標明目標與採用條件，再調整配置與實作。用同一提交的鎖檔、有效設定與執行結果確認後，才將目標改列為現況。只改內部實作且指南仍正確時，沿用原文。

業務語意以來源 Context 與公開契約為準。用 TypeScript Native 追查符號與呼叫端，用 [Oracles](codex.md#tanstack-oracles) 探索跨輸入、狀態或重送順序的反例。

| 責任／任務             | 權威入口                                                                                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 業務與架構             | [Domain Map](../../src/contexts/domain-map.md)、[來源 Context 索引](../../src/contexts/README.md)、[架構](architecture.md)、[基礎模型](foundational-models.md)、[構件安置](context-structure.md) |
| 工作方式、環境及交付   | [Codex](codex.md)、[pnpm／Node](pnpm.md)、[GitHub](github.md)、[CI 分工](github.md#ci-責任邊界)                                                                                                                                    |
| 正式操作與驗收         | [Operation 指南與清冊](operations.md)、[Operation 契約](../../src/core/operation/README.md)、[用例語意驗收](use-case-semantic-review.md)、[Playwright](playwright.md)                            |
| 語言、風格、型別與品質 | [TypeScript／註釋](typescript.md)、[Oxfmt](oxfmt.md)、[Oxlint](oxlint.md)、[AST](ast.md)、[UI 架構驗收](ui-architecture-verification.md)                                                 |
| 依賴、符號與局部來源   | [Graphify](graphify.md)、[ast-grep](ast-grep.md)、[TypeScript Native LSP](typescript-native-lsp.md)、[Repomix](repomix.md)                                                                       |
| 官方文件與技能         | [Context7](context7.md)、[OpenAI Docs](openai-docs.md)、[Skills](skills.md)                                                                                                                      |
| Web UI 與建置          | [TanStack](tanstack.md)、[shadcn](shadcn.md)、[Vite](vite.md)、[Nitro](nitro.md)                                                                                                                 |
| Firebase／Google Cloud | [Firebase](firebase.md)、[Firebase 接線](../../src/infrastructure/integrations/firebase/README.md)                                                                                               |
| LINE 與群聊            | [LINE](line.md)、[LIFF Mock](liff-mock.md)、[群組接入](line-group-integration.md)、[Conversation 操作](line-conversation.md)                                                                     |
