# 多通道工作入口與 Rich Menu（候選設計）

v0.1 · 2026-12-18 · 基準提交 `fcaec63d7148aee6dbccf4b2977f27469176279a`。本組文件由既有設計討論整理，尚未實作或驗收，不新增領域權威，不授予正式發布、資料遷移或生產寫入權限。

## 文件閱讀順序

| 文件 | 責任 |
| --- | --- |
| [PRD](prd.md) | 產品需求、情境與 MVP |
| [SPEC](spec.md) | 行為契約、失敗與驗收案例 |
| [Architecture](architecture.md) | 候選整合責任與架構落點 |
| [Design](design.md) | 候選入口、操作旅程與介面 |
| [Plan](plan.md) | 開發里程碑及發布閘門 |
| [TODO](todo.md) | 待辦及驗收清單 |

## 既有權威與採用限制

- [Rich Menu 統一契約](../../line/rich-menu.md) 是既有版型及發布契約的候選設計來源；本組只補充身分生命週期、工作上下文與跨通道使用情境，不另建發布權威。
- [現行 LINE 操作與發布](../../../development/integrations/line/README.md) · [群組權責](../../line/group/boundaries.md) · [群組交互](../../line/group/interaction.md)。
- [四域索引](../../../../src/contexts/README.md) · [Domain Map](../../../../src/contexts/domain-map.md) · [現行架構](../../../development/architecture.md)。
- 現行規則由來源 Context 與具名契約負責。外部協作者不因直接授權取得簽到資格；任何政策變更須獨立核准。
- M01–M09 是本提案的里程碑，不替代既有 Rich Menu 收斂計畫；正式接線前確認重疊及採用順序。所有任務仍待執行。

此組文檔以命名慣例使用小寫檔名；流程以文字表達，不新增重複 Mermaid 圖源。
