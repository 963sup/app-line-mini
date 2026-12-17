# 專案文件

架構文件說明系統如何組成，設計文件說明特定能力的取捨，開發指南說明如何實作與驗收。

<a id="diagram-01"></a>

```mermaid
mindmap
  root((文件導覽))
    業務判定
      來源章程
      操作與驗收
    設計取捨
      候選模型
      啟用條件
    實作驗證
      開發指南
      測試入口
```

## 文件索引

[圖解導覽](design/README.md#圖解導覽)可從打卡、積分、群組或工作規劃追查流程。[設計索引](design/README.md)按業務問題連到現行架構、能力規格與候選提案。

| 任務                 | 現有入口                                                                                                                                                                                                                                                                                                                                        |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 產品能力與使用者流程 | [平台審核 MVP（提案）](design/platform/review.md)、[Context 索引](../src/contexts/README.md)、[頁面路由導覽](../src/app/pages/README.md)、[傳輸入口](../src/routes/README.md)                                                                                                                                                                   |
| 架構                 | [DDD × Hexagonal 參考架構](architecture/README.md)、[現行架構](development/architecture.md)                                                                                                                                                                                                                                                     |
| 領域模型             | [組織治理、資源管理與協作（候選）](design/platform/domain-model.md)                                                                                                                                                                                                                                                                             |
| 能力設計             | [LINE 交互](design/line/group/interaction.md)、[群組訊息治理](design/line/group/message-policy.md)、[交談交易設計](design/line/conversation/architecture.md)、[指派通知](design/collaboration/notification-threads.md)、[全域資源](design/collaboration/global-resource-views.md)、[Repository Insights](design/repository/insights/ui-spec.md) |
| 開發                 | [依任務選開發指南與工具](development/README.md#任務路由矩陣)                                                                                                                                                                                                                                                                                    |
| 維運                 | [環境導覽](../src/environments/README.md)、[Firebase 整合](../src/infrastructure/integrations/firebase/README.md)、[GitHub 工作流程指南](development/workflow/github.md)                                                                                                                                                                        |
| 技術參考             | [API 路由表](../src/routes/api/README.md)、[Operation 契約](../src/core/operation/README.md)、[專案命令與依賴](../package.json)                                                                                                                                                                                                                 |

### Repository 需求驅動的響應式視圖

[設計與同步契約](design/repository/reactive-views/README.md) · [公理與驗收](design/repository/reactive-views/laws.md) · [程式、網址與資料路徑](design/repository/reactive-views/paths.md)

[多通道工作入口與 Rich Menu（候選）](design/platform/multi-channel-work-entry/README.md)：產品需求、規格、架構、設計、開發計畫及待辦。

## 文件安置與權威

業務規則與交付狀態由來源 Context 維護。技術版本與執行方式以鎖檔、專案設定及程式為準。跨領域主題依主要責任安置，需要其他領域的決策時直接連到來源。規劃中的目錄等有文件時再建立。

## 圖表權威

依[圖表權威規則](development/tooling/mermaid.md)維護來源圖及衍生清冊。

## 維護與驗收

- 文件名稱採 kebab-case。目錄入口用 `README.md`；局部獨有的代理規則放在最近共同父層的 `AGENTS.md`。
- 經授權的變更直接更新來源規格及受影響引用；未決政策與生效條件保留在來源章程，歷史版本與理由由 Git 保存。區分現行、候選、已驗收與歷史狀態；責任變更需有相應驗收證據。引用文件不授予部署或正式寫入權限。
- 數據、圖譜及測試結果記錄版本、環境、命令和範圍。規範衝突或證據不足時標明差異，回查來源所有者與實作。
- 更名、移動或更改標題時，核對路徑、錨點與自動化引用。現行架構矩陣、Operation 指南與 API 路由表沿用既有位置。
- 依[驗收入口](development/workflow/pnpm.md#驗收入口)核對連結、命令及權責一致性。
