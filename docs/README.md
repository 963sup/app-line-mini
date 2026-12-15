# 專案文件

依[根層規則](../AGENTS.md)與[文件指引](AGENTS.md)，從本次任務對應的入口查找來源。

## 文件索引

[LINE 群組責任與驗收](design/line-group-boundaries.md)說明渠道綁定、交互及對話證據的模組邊界與驗收法則。

| 任務                 | 現有入口                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 產品能力與使用者流程 | [平台審核 MVP（提案）](design/platform-review.md)、[Context 索引](../src/contexts/README.md)、[頁面路由導覽](../src/app/pages/README.md)、[傳輸入口](../src/routes/README.md)                                                                                                                                                                                                        |
| 架構                 | [圖面索引](architecture/README.md)、[現行架構](development/architecture.md)                                                                                                                                                                                                                                                                                                          |
| 領域模型             | [組織治理、資源管理與協作（候選）](design/domain-model.md)                                                                                                                                                                                                                                                                                                                           |
| 能力設計             | [GroupScribe](design/groupscribe-capability-extraction.md)、[LINE 交互](design/line-group-interaction.md)、[群組訊息治理](design/line-group-message-policy.md)、[交談交易設計](design/line-conversation-architecture.md)、[指派通知](design/notification-threads.md)、[全域資源](design/global-resource-views.md)、[Repository Insights](design/repository-insights-architecture.md) |
| 開發                 | [依任務選開發指南與工具](development/README.md#任務路由矩陣)、[Operation 開發](development/operations.md)                                                                                                                                                                                                                                                                            |
| 維運                 | [環境導覽](../src/environments/README.md)、[Firebase 整合](../src/infrastructure/integrations/firebase/README.md)、[GitHub 工作流程指南](development/github.md)                                                                                                                                                                                                                      |
| 技術參考             | [API 路由表](../src/routes/api/README.md)、[Operation 契約](../src/core/operation/README.md)、[專案命令與依賴](../package.json)                                                                                                                                                                                                                                                      |

## 文件安置與權威

| 分類                  | 何時使用與核對來源                                                                       |
| --------------------- | ---------------------------------------------------------------------------------------- |
| product/（規劃中）    | 記錄需求、使用者旅程、Roadmap 與驗收目標。交付狀態依實際入口與測試。                     |
| architecture/         | 描述系統結構、Context 關係與技術選型。邊界依來源章程、公開契約及現行架構矩陣。           |
| design/               | 描述具名能力的資料、授權、互動與驗收條件。業務不變量及通用語言由來源 Context 維護。      |
| development/          | 說明實作、工具與測試方法。版本及命令依鎖檔、設定、程式與官方文件。                       |
| operations/（規劃中） | 記錄環境、部署、監控、事故與復原。依平台設定、工作流程及執行證據維護，憑證留在授權環境。 |
| reference/（規劃中）  | 索引 API、術語與設定，優先引用來源契約及可生成的清冊。                                   |

依主要責任安置測試、資安等跨類主題，可跨類引用。規劃中的目錄待有文件時才建立。程式構件的位置查[原始碼導覽](../src/README.md)。

## 維護與驗收

- 文件名稱採 kebab-case。目錄入口用 `README.md`；局部獨有的代理規則放在最近共同父層的 `AGENTS.md`。
- 經授權的變更直接更新來源規格及受影響引用；未決政策與生效條件保留在來源章程，歷史版本與理由由 Git 保存。區分現行、候選、已驗收與歷史狀態；責任變更需有相應驗收證據。引用文件不授予部署或正式寫入權限。
- 數據、圖譜及測試結果記錄版本、環境、命令和範圍。規範衝突或證據不足時標明差異，回查來源所有者與實作。
- 更名、移動或更改標題時，核對路徑、錨點與自動化引用。現行架構矩陣、Operation 指南與 API 路由表沿用既有位置。
- 依[驗收入口](development/pnpm.md#驗收入口)核對連結、命令及權責一致性。本頁格式以 `pnpm exec prettier --check docs/README.md` 驗證。
