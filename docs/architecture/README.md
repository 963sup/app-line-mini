# 架構圖面索引

現行原始碼分層、依賴矩陣與執行流程見 [TanStack Start 架構](../development/architecture.md)（我們正在前往 [V2 目標架構](../development/architecture-change-v2.md)）。以下圖面描述業務與平台概念。

- [系統架構總覽](system-architecture-overview.svg)
- [Domain 與業務不變量](domain-driven-design-overview.svg)
- [Context 內的 Port 與 Adapter](bounded-context-ports-and-adapters.svg)
- [跨 Context 合作](context-mapping-patterns.svg)
- [匯入與依賴方向](hexagonal-architecture-dependency-direction.svg)
- [LINE 平台邊界](line-platform-overview.svg)
- [Messaging API 與 Webhook](line-messaging-api-architecture.svg)
- [MINI App 與 LIFF](app-line-mini-architecture.svg)

工作區上層的 AGENTS.md 仍以固定數量描述圖面；該檔位於專案外，待工作區維護者將其改為引用本索引。
