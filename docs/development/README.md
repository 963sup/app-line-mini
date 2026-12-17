# 開發指南索引

[四域決策](../architecture/adr/0001-context-boundaries.md) · [權責與驗收](architecture.md#權責與驗收) · [遷移缺口](refactoring.md#尚未完成)

## 任務路由矩陣

先讀適用指令。選工具、調整驗收或責任邊界時查[專項指南](#專項指南)。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Start{"手上有什麼線索？"}
    Start -->|操作 ID| ID["查完整 ID，沿傳輸入口追到來源用例"]
    Start -->|資源或業務規則| Owner["查來源章程，歸屬不明時查模組地圖"]
    Start -->|匯入關係| Dep["定位匯入者，分查准入與呼叫順序"]
    Start -->|失敗案例| Error["從失敗測試重現，沿呼叫鏈找首次偏離"]
    ID --> Scope["核對來源、消費者與預期結果"]
    Owner --> Scope
    Dep --> Scope
    Error --> Scope
    Scope --> Test["按影響範圍選驗收"]
    Test -->|證據衝突| Scope
```

[完整 ID 查詢](workflow/codex.md#按需讀取文件) · [來源用例](../../src/contexts/README.md#從需求找到修改點) · [領域索引](../../src/contexts/README.md#領域文件閱讀索引) · [模組地圖](../../src/contexts/domain-map.md#domain-module-map)

[依賴圖](architecture.md#整體依賴圖) · [邊界矩陣](architecture.md#跨邊界依賴矩陣) · [執行流程](architecture.md#執行流程) · [預期行為](verification/use-case-semantics.md#證明責任) · [驗收入口](workflow/pnpm.md#驗收入口)

跨域時核對兩端契約與交易。ID 未知或有多個入口時，從來源用例反查接線與消費者。

## 專項指南

依任務選擇目錄。查架構邊界與操作契約時，直接從[架構基準](architecture.md)與[操作清冊](operations.md)開始。 後續移交與驗收見[四域重構計畫](refactoring.md)。

| 目錄                      | 適用情境                               |
| ------------------------- | -------------------------------------- |
| [基礎模型](foundations/)  | 釐清業務語意與程式碼歸屬               |
| [開發流程](workflow/)     | 準備環境、使用 Codex 與交付變更        |
| [程式規範](standards/)    | 撰寫 TypeScript、排版與處理靜態診斷    |
| [驗收](verification/)     | 選擇架構檢查、用例與瀏覽器測試         |
| [技術棧](stack/)          | 組合頁面、設定框架與建置服務           |
| [外部整合](integrations/) | 接入 Firebase 或 LINE                  |
| [開發工具](tooling/)      | 追查符號與依賴、查閱官方文件與管理技能 |

按問題看圖：[HTTP 與 RPC 如何共用用例](operations.md#傳輸選擇與責任) · [跨域事件何時重送](architecture.md#整合事件與可靠投遞) · [群組與資源如何配對](integrations/line/group-integration.md#組合設定介面) · [如何確認 LINE 已受理](integrations/line/conversation.md#診斷與重送) · [哪些 CI 工作可以並行](workflow/github.md#ci-責任邊界)

變更工具、驗收入口或責任邊界時，先更新對應指南，標明目標與採用條件，再調整配置與實作。用同一提交的鎖檔、有效設定與執行結果確認後，才將目標改列為現況。只改內部實作且指南仍正確時，沿用原文。

用 TypeScript Native 追查符號與呼叫端，用 [Oracles](workflow/codex.md#tanstack-oracles) 探索跨輸入、狀態或重送順序的反例。

| 責任／任務             | 權威入口                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 業務與架構             | [Domain Map](../../src/contexts/domain-map.md)、[來源 Context 索引](../../src/contexts/README.md)、[架構](architecture.md)、[基礎模型](foundations/foundational-models.md)、[構件安置](architecture.md#context-構件安置) |
| 工作方式、環境及交付   | [Codex](workflow/codex.md)、[pnpm／Node](workflow/pnpm.md)、[GitHub](workflow/github.md)、[CI 分工](workflow/github.md#ci-責任邊界)                                                                                      |
| 正式操作與驗收         | [Operation 指南與清冊](operations.md)、[Operation 契約](../../src/core/operation/README.md)、[用例語意驗收](verification/use-case-semantics.md)、[Playwright](verification/playwright.md)                                |
| 語言、風格、型別與品質 | [TypeScript／註釋](standards/typescript.md)、[Oxfmt](standards/oxfmt.md)、[Oxlint](standards/oxlint.md)、[AST](verification/ast.md)、[UI 架構驗收](verification/ui-architecture.md)                                      |
| 依賴、符號與局部來源   | [Graphify](tooling/graphify.md)、[ast-grep](verification/ast.md#ast-grep-語法搜尋)、[TypeScript Native LSP](tooling/typescript-native-lsp.md)、[Repomix](workflow/codex.md#外部文件技能與來源封裝)                       |
| 官方文件與技能         | [Context7](workflow/codex.md#外部文件技能與來源封裝)、[OpenAI Docs](tooling/openai-docs.md)、[Skills](workflow/codex.md#外部文件技能與來源封裝)                                                                          |
| Web UI 與建置          | [TanStack](stack/tanstack.md)、[shadcn](stack/shadcn.md)、[Vite](stack/vite.md)、[Nitro](stack/vite.md#nitro-與-vercel)                                                                                                  |
| Firebase／Google Cloud | [Firebase](integrations/firebase.md)、[Firebase 接線](../../src/infrastructure/integrations/firebase/README.md)                                                                                                          |
| LINE 與群聊            | [LINE](integrations/line/README.md)、[LIFF Mock](integrations/line/liff-mock.md)、[群組接入](integrations/line/group-integration.md)、[Conversation 操作](integrations/line/conversation.md)                             |
