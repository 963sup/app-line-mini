# 開發指南索引

## 任務路由矩陣

先定位待解問題、權威來源與最小充分證據，再選用指南；不要求全量閱讀或固定工具順序。業務規則歸來源 Context，架構約束歸適用 AGENTS.md 與現行架構，命令及版本歸專案設定。未決政策留在來源的生效條件；Git 保存歷史與理由。

| 責任／任務             | 權威入口                                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 業務與架構             | [Domain Map](../../src/contexts/domain-map.md)、[來源 Context 索引](../../src/contexts/README.md)、[架構](architecture.md)、[基礎模型](foundational-models.md)、[構件安置](context-structure.md)   |
| 工作方式、環境及交付   | [Codex](codex.md)、[pnpm／Node](pnpm.md)、[GitHub](github.md)                                                                                                                                      |
| 正式操作與驗收         | [Operation 指南與清冊](operations.md)、[Finance 費率與審核](../../src/contexts/finance/ports.md)、[Operation 契約](../../src/core/operation/README.md)、[用例語意驗收](use-case-semantic-review.md)、[Playwright](playwright.md) |
| 語言、風格、型別與品質 | [TypeScript／註釋](typescript.md)、[Prettier](prettierrc.md)、[Oxlint](oxlint.md)、[AST](ast.md)、[UI 架構驗收](ui-architecture-verification.md)                                                   |
| 依賴、符號與局部來源   | [Graphify](graphify.md)、[ast-grep](ast-grep.md)、[TypeScript Native LSP](typescript-native-lsp.md)、[Repomix](repomix.md)                                                                         |
| 官方文件與技能         | [Context7](context7.md)、[OpenAI Docs](openai-docs.md)、[Skills](skills.md)                                                                                                                        |
| Web UI 與建置          | [TanStack](tanstack.md)、[shadcn](shadcn.md)、[Vite](vite.md)、[Nitro](nitro.md)                                                                                                                   |
| Firebase／Google Cloud | [Firebase](firebase.md)、[Firebase 接線](../../src/infrastructure/integrations/firebase/README.md)                                                                                                 |
| LINE 與群聊            | [LINE](line.md)、[LIFF Mock](liff-mock.md)、[群組接入](line-group-integration.md)、[Conversation 操作](line-conversation.md)                                                                       |

## 指南索引

上表完整列出本目錄具名指南。技術問題查鎖定版本與官方文件；業務與授權問題先查來源，不以工具索引替代規則。歷史驗收紀錄不是目前版本的驗收證據。
